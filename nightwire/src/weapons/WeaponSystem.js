import * as THREE from 'three';
import { WEAPONS, KNIFE } from './defs.js';
import { applyUpgrades, fragCapacity } from '../modes/progression.mjs';
import { pullTrigger } from './trigger.js';
import { makeViewmodel, makeGun, applyViewSkin } from './Viewmodel.js';
import { LOOK } from '../fx/look.mjs';
import { isTracerRound } from './ballistics.mjs';
import { weaponSpecFor } from './weaponSpecs.mjs';
import { adsStep, reloadPose, recoilPose, raisePose, sprintPose, slidePose, throwPose } from './anim.mjs';
import { sprintReady, sprintSpreadScale, movementSpreadScale, reloadDuration, damageAtRange, recoilRecovery, recoverShareFor } from './handling.mjs';

export class WeaponSystem {
  constructor(game) {
    this.game = game;
    this.index = 0;
    // Effective defs: base stats with the armory upgrades from the profile applied.
    const prof = game.profile;
    this.defs = WEAPONS.map((w) => applyUpgrades(w, prof?.upgrades?.[w.id]));
    this.owned = new Set(prof?.owned || WEAPONS.filter((w) => !w.price).map((w) => w.id));
    this.def = this.defs[0];
    this.ammo = this.defs.map((w) => ({ mag: w.mag, reserve: w.reserve }));
    this.fragMax = fragCapacity(prof);
    this.frags = this.fragMax;
    this.burstLeft = 0;
    this.cooldown = 0;
    this.reloading = 0;
    this.reloadDur = 1.6;
    this.reloadEmpty = false;
    this.throwT = 0;
    this.recoilI = 0;
    this.shotCount = 0;
    this._muzzlePos = new THREE.Vector3();
    this.ads = false;
    this.adsBlend = 0; // 0 hip → 1 sights, drives gun pose, spread and FOV
    this.kickRoll = 1;
    this.raiseT = 1; // weapon-raise animation after a switch
    this.spread = 0;
    this.kick = 0;
    this.meleeT = 0;
    this._held = false;
    this._sprinting = false;
    this._sinceSprint = 99; // sprint-to-fire readiness clock (handling.mjs)
    this.sprintReady = 1;
    this.recoilDebt = 0;
    this.recoverT = 0;
    this.vm = makeViewmodel(game.skins.identity, this.def);
    this.vm.visible = false;
    game.camera.add(this.vm);
    this._ray = new THREE.Raycaster();
    this._dir = new THREE.Vector3();
    this._origin = new THREE.Vector3();
  }

  get mag() { return this.ammo[this.index]; }

  /** Re-reads the profile after an armory purchase (menu only, before a run starts). */
  refresh() {
    const prof = this.game.profile;
    this.defs = WEAPONS.map((w) => applyUpgrades(w, prof?.upgrades?.[w.id]));
    for (const id of prof?.owned || []) this.owned.add(id);
    this.ammo = this.defs.map((w) => ({ mag: w.mag, reserve: w.reserve }));
    this.fragMax = fragCapacity(prof);
    this.frags = this.fragMax;
    this.def = this.defs[this.index];
  }

  /** Only owned guns are selectable; dir is the search direction when slot i is locked. */
  isOwned(i) {
    return this.owned.has(WEAPONS[i]?.id);
  }

  grant(id) {
    const i = WEAPONS.findIndex((w) => w.id === id);
    if (i < 0) return false;
    const fresh = !this.owned.has(id);
    this.owned.add(id);
    const a = this.ammo[i];
    a.mag = this.defs[i].mag;
    a.reserve = Math.max(a.reserve, this.defs[i].reserve);
    return fresh;
  }

  setWeapon(i, dir = 1) {
    const n = WEAPONS.length;
    let k = ((i % n) + n) % n;
    for (let s = 0; s < n && !this.isOwned(k); s++) k = (((k + (dir < 0 ? -1 : 1)) % n) + n) % n;
    if (!this.isOwned(k)) return;
    this.index = k;
    this.def = this.defs[this.index];
    this.burstLeft = 0;
    this.reloading = 0;
    this.reloadEmpty = false;
    this.recoilI = 0;
    this.raiseT = 0;
    this._magY = null;
    this._boltZ = null;
    this._pumpZ = null;
    this._held = false;
    const old = this.vm.getObjectByName('gun');
    if (old) this.vm.remove(old);
    const gun = makeGun(this.def, this.game.skins.identity);
    gun.name = 'gun';
    gun.position.set(0.15, -0.14, -0.46);
    this.vm.add(gun);
    applyViewSkin(this.vm, this.game.skins.identity);
  }

  restock() {
    this.defs.forEach((w, i) => { this.ammo[i].mag = w.mag; this.ammo[i].reserve = w.reserve; });
    this.frags = this.fragMax;
  }

  /** Wave resupply: tops reserves up by a fraction of the default reserve, never above 2x. */
  resupply(frac = 0.5) {
    this.defs.forEach((w, i) => {
      const a = this.ammo[i];
      a.reserve = Math.min(w.reserve * 2, a.reserve + Math.ceil(w.reserve * frac));
    });
    this.frags = Math.min(this.fragMax, this.frags + 1);
  }

  addFrags(n) {
    this.frags = Math.min(this.fragMax + 2, this.frags + n);
  }

  _startReload() {
    this.reloadEmpty = this.mag.mag <= 0;
    this.reloadDur = reloadDuration(this.def, this.reloadEmpty);
    this.reloading = this.reloadDur;
    this.game.audio?.reload();
  }

  update(dt) {
    const g = this.game;
    if (g.player.inVehicle || g.mode !== 'play') {
      this.vm.visible = false;
      return;
    }
    this.vm.visible = true;
    for (let i = 0; i < WEAPONS.length && i < 9; i++) {
      if (g.input.pressed(`Digit${i + 1}`)) {
        if (this.isOwned(i)) this.setWeapon(i);
        else g.hud.notify(`${WEAPONS[i].name} LOCKED · ARMORY ${WEAPONS[i].price} CR`);
      }
    }
    if (g.input.weaponStep) {
      const step = Math.sign(g.input.weaponStep);
      this.setWeapon(this.index + step, step);
      g.input.weaponStep = 0;
    }
    if (g.input.wheel) { const step = Math.sign(g.input.wheel); this.setWeapon(this.index + step, step); g.input.wheel = 0; }
    if ((g.input.pressed('KeyQ') || g.touchFrag) && !g.input.blocked) {
      g.touchFrag = false;
      this.throwFrag();
    }

    // Sprinting carries the gun low: no ADS, and accuracy only returns as the
    // sprint-to-fire readiness curve (handling.mjs) climbs back to 1.
    this._sprinting = !!(g.player.sprint && (g.player._speed || 0) > 3.5 && g.player.onGround && (g.player.slideT || 0) <= 0);
    this._sinceSprint = this._sprinting ? 0 : this._sinceSprint + dt;
    this.sprintReady = sprintReady(this._sinceSprint, this.def);
    this.throwT = Math.max(0, this.throwT - dt);
    this.ads = (g.input.ads || g.touchAds || g.input.padAds) && !this.reloading && !g.input.blocked && !this._sprinting && this.throwT <= 0;
    this.adsBlend = adsStep(this.adsBlend, this.ads, dt);
    this.raiseT = Math.min(1, this.raiseT + dt / 0.28);
    this.cooldown = Math.max(0, this.cooldown - dt);
    // Kick impulse decays exponentially: sharp snap, soft settle (was linear).
    this.kick *= Math.exp(-11 * dt);
    if (this.kick < 0.001) this.kick = 0;
    const spreadTarget = THREE.MathUtils.lerp(this.def.spreadHip, this.def.spreadAds, this.adsBlend)
      * sprintSpreadScale(this.sprintReady)
      * movementSpreadScale(g.player._speed || 0, this.adsBlend, g.player.crouch, !g.player.onGround);
    this.spread = THREE.MathUtils.lerp(this.spread, spreadTarget, 1 - Math.exp(-8 * dt));
    const reloadProg = this.reloading > 0 ? 1 - Math.max(0, this.reloading) / (this.reloadDur || this.def.reload) : -1;
    if (this.reloading > 0) {
      this.reloading -= dt;
      const mag = this.vm.getObjectByName('mag');
      if (mag) {
        // Staged reload: mag drops, hangs, seats with a tap (empty adds bolt-rack).
        const pose = reloadPose(reloadProg, this.reloadEmpty);
        if (this._magY == null) this._magY = mag.position.y;
        mag.position.y = this._magY - pose.magDrop * 0.19;
        mag.rotation.x = pose.magTilt;
      }
      if (this.reloading <= 0) {
        const need = this.def.mag - this.mag.mag;
        const take = Math.min(need, this.mag.reserve);
        this.mag.mag += take;
        this.mag.reserve -= take;
        this.reloadEmpty = false;
        if (mag) { mag.position.y = this._magY ?? -0.1; mag.rotation.x = 0; }
      }
    }
    if ((g.input.pressed('KeyR') || g.touchReload) && this.reloading <= 0 && this.mag.mag < this.def.mag && this.mag.reserve > 0) {
      g.touchReload = false;
      this._startReload();
    }

    this.meleeT = Math.max(0, this.meleeT - dt);
    if ((g.input.pressed('KeyG') || g.input.pressed('KeyV')) && this.meleeT <= 0) this.melee();

    const held = (g.input.fire || g.touchFire || g.input.padFire) && !g.input.blocked;
    // Recoil recovery: the recoverable share of the climb (per weapon class,
    // handling.mjs) drifts back once the trigger rests ~90 ms.
    this.recoverT = held ? 0 : this.recoverT + dt;
    const recovery = recoilRecovery(this.recoilDebt, dt, this.def, this.recoverT);
    if (recovery.back) {
      g.player.pitch -= recovery.back;
      this.recoilDebt = recovery.debt;
    }
    const firing = pullTrigger(this.def.mode || 'auto', held, this._held);
    this._held = held;
    // Burst: the rising edge arms N shots, they fire at the gun's rpm, then a short gap.
    if (this.burstLeft > 0 && this.cooldown <= 0 && this.reloading <= 0) {
      if (this.mag.mag > 0) {
        this.shoot();
        this.burstLeft -= 1;
        if (this.burstLeft <= 0) this.cooldown += this.def.burstGap || 0.25;
      } else this.burstLeft = 0;
    } else if (this.def.mode === 'burst' && firing && this.cooldown <= 0 && this.reloading <= 0 && this.mag.mag > 0) {
      this.burstLeft = (this.def.burst || 3) - 1;
      this.shoot();
      if (this.burstLeft <= 0) this.cooldown += this.def.burstGap || 0.25;
    } else if (firing && this.cooldown <= 0 && this.reloading <= 0) {
      if (this.mag.mag <= 0) {
        if (this.mag.reserve > 0) this._startReload();
        else g.audio?.dry();
      } else this.shoot();
    }

    const hip = new THREE.Vector3(0.15, -0.14, -0.46);
    const ads = new THREE.Vector3(0.0, -0.145, -0.32);
    const gun = this.vm.getObjectByName('gun');
    const throwProg = this.throwT > 0 ? 1 - this.throwT / 0.42 : -1;
    if (gun) {
      const target = hip.lerp(ads, this.adsBlend);
      gun.position.lerp(target, 1 - Math.exp(-18 * dt));
      const rp = recoilPose(this.kick, this.kickRoll, this.def.kick);
      const raise = raisePose(this.raiseT);
      const sprint = sprintPose(this._sprinting ? 1 : 1 - this.sprintReady);
      const slide = slidePose(g.player.slideBlend || 0);
      const thr = throwProg >= 0 ? throwPose(throwProg) : { dip: 0, pitch: 0, roll: 0 };
      const reload = reloadProg >= 0
        ? reloadPose(reloadProg, this.reloadEmpty)
        : { gunDip: 0, gunPitch: 0, boltBack: 0 };
      gun.rotation.x = rp.pitch + raise.pitch + reload.gunPitch + sprint.pitch + slide.pitch + thr.pitch;
      gun.position.z += rp.back + (reload.boltBack || 0);
      gun.position.y += rp.rise - raise.dip - reload.gunDip - sprint.dip - slide.dip - thr.dip;
      this._kickRollPose = rp.roll + raise.roll + sprint.roll + slide.roll * (1 - this.adsBlend * 0.65) + thr.roll;
      // Reciprocating bolt / slide on fire and empty-reload bolt rack
      const bolt = gun.getObjectByName('bolt');
      if (bolt) {
        if (this._boltZ == null) this._boltZ = bolt.position.z;
        const travel = weaponSpecFor(this.def).boltTravel || 0.05;
        const boltPush = Math.max(this.kick * travel, (reload.boltBack || 0) * 1.8);
        bolt.position.z = this._boltZ + boltPush;
      }
      // Shotgun pump cycling after a shot
      const pump = gun.getObjectByName('pump');
      if (pump) {
        if (this._pumpZ == null) this._pumpZ = pump.position.z;
        const cd = this.cooldown / (60 / (this.def.rpm || 78));
        const pumpWave = cd > 0.15 && cd < 0.75 ? Math.sin(((cd - 0.15) / 0.6) * Math.PI) : 0;
        pump.position.z = this._pumpZ + pumpWave * 0.075;
      }
    }
    if (g.input.pressed('KeyI') && !this.reloading) this.inspect();
    const arms = this.vm.userData.arms;
    if (gun && arms) {
      arms.update(gun, this.def.type, {
        dt,
        look: g.player.lookDelta || { x: 0, y: 0 },
        bob: g.player.bob,
        moving: (g.player._speed || 0) > 1.2 && g.player.onGround && (g.player.slideT || 0) <= 0,
        sprint: g.player.sprint && (g.player._speed || 0) > 3.5,
        ads: this.ads,
        adsBlend: this.adsBlend,
        kickRoll: this._kickRollPose || 0,
        reload: reloadProg,
        reloadEmpty: this.reloadEmpty,
        throwT: throwProg,
        motion: !!g.settings.motion,
      });
    }
    const knife = this.vm.getObjectByName('knife');
    if (knife) {
      knife.visible = this.meleeT > 0.05;
      if (knife.visible) knife.rotation.x = -Math.sin((KNIFE.time - this.meleeT) / KNIFE.time * Math.PI) * 1.2;
    }
  }

  shoot() {
    const g = this.game;
    this.mag.mag -= 1;
    this.cooldown = 60 / this.def.rpm;
    const rec = this.def.recoil[this.recoilI % this.def.recoil.length];
    this.recoilI++;
    const climb = rec[1] * 0.045 * this.def.kick;
    g.player.pitch += climb;
    this.recoilDebt += climb * recoverShareFor(this.def);
    g.player.yaw += rec[0] * 0.05 * this.def.kick;
    this.kick = 1;
    this.kickRoll = rec[0] < 0 ? -1 : 1;
    const cine = g.qualityProfile?.cinematic ?? 1;
    if (g.settings.motion && !g.settings.reducedFx) g.player.fovPunch = 1.6 * this.def.kick * cine;
    g.audio?.gun(this.def.type, g.player.pos, this.def.silent ? 0.28 : 1);
    this.shotCount += 1;
    const muzzleNode = this.vm.getObjectByName('muzzle');
    if (muzzleNode) muzzleNode.getWorldPosition(this._muzzlePos);
    else g.camera.getWorldPosition(this._muzzlePos);
    g.fx.muzzle(g.camera, this.def.type, !!this.def.silent, this.def, this._muzzlePos);
    g.player.addTrauma?.((0.08 + this.def.kick * 0.1) * cine);
    g.neon?.react(g.player.pos, 0.6 + this.def.kick * 0.4);
    const pellets = this.def.pellets || 1;
    let hit = false;
    let head = false;
    for (let i = 0; i < pellets; i++) {
      const r = this._pellet();
      if (r) { hit = true; head = head || r === 'head'; }
    }
    g.director?.onShot(hit, head);
    // Suppressed guns don't raise Heat.
    if (!this.def.silent) g.heat?.onShot();
  }

  _pellet() {
    const g = this.game;
    g.camera.getWorldDirection(this._dir);
    this._dir.x += (Math.random() - 0.5) * this.spread * 2;
    this._dir.y += (Math.random() - 0.5) * this.spread * 2;
    this._dir.z += (Math.random() - 0.5) * this.spread * 2;
    this._dir.normalize();
    g.camera.getWorldPosition(this._origin);
    const npcHit = g.npcs.rayHit(this._origin, this._dir, this.def.range);
    const worldHit = g.world.collision.raycast(this._origin, this._dir, this.def.range);
    let end = this._origin.clone().addScaledVector(this._dir, this.def.range);
    let result = null;
    if (npcHit && (!worldHit || npcHit.t <= worldHit.t)) {
      end = npcHit.point;
      const head = npcHit.head;
      const dmg = damageAtRange(this.def.damage, npcHit.t, this.def) * (head ? 1.8 : 1);
      const res = g.npcs.hurt(npcHit.npc, dmg, head);
      g.hud.hitmarker(head, res === 'kill');
      if (res === 'kill') g.hitstop?.(head);
      g.audio?.impact(true, end);
      g.fx.decal(end, npcHit.normal || this._dir.clone().negate(), true);
      g.fx.impact(end, npcHit.normal || this._dir.clone().negate(), true);
      result = head ? 'head' : 'body';
    } else if (worldHit) {
      end = worldHit.point;
      g.audio?.impact(false, end);
      g.fx.decal(end, worldHit.normal, false);
      g.fx.impact(end, worldHit.normal, false);
      g.fx.maybeRicochet(end, this._dir, worldHit.normal, this.def, false);
    }
    const tracer = isTracerRound(this.shotCount, this.def);
    const startPt = this._muzzlePos.lengthSq() > 0.01 ? this._muzzlePos : this._origin.clone().add(this._dir.clone().multiplyScalar(0.5));
    g.fx.bullet(startPt, end, this.def, { tracer });
    if (tracer) g.fx.tracer(startPt, end, LOOK.tracer[this.def.type] || LOOK.tracer.rifle);
    return result;
  }

  throwFrag() {
    const g = this.game;
    if (this.frags <= 0) { g.hud.notify('NO FRAGS'); g.audio?.dry(); return; }
    if (!g.grenades) return;
    this.frags -= 1;
    this.throwT = 0.42;
    g.camera.getWorldDirection(this._dir);
    g.camera.getWorldPosition(this._origin);
    g.grenades.throw(this._origin.clone().addScaledVector(this._dir, 0.5), this._dir.clone());
  }

  inspect() {
    this.vm.userData.arms?.inspect();
  }

  melee() {
    const g = this.game;
    this.meleeT = KNIFE.time;
    g.audio?.melee();
    g.camera.getWorldDirection(this._dir);
    g.camera.getWorldPosition(this._origin);
    const hit = g.npcs.rayHit(this._origin, this._dir, KNIFE.range);
    if (hit) {
      const res = g.npcs.hurt(hit.npc, KNIFE.damage, false, 'melee');
      g.hud.hitmarker(false, res === 'kill');
      if (res === 'kill') g.hitstop?.(false);
    }
  }
}
