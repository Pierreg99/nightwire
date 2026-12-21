import * as THREE from 'three';
import { mat, boxMesh } from '../world/props.mjs';
import { makeHuman } from './HumanBody.mjs';
import { HumanAnimator } from './HumanAnimator.mjs';
import { flinchFor, suppressStep, aimFactor, fireDelayScale, spreadScale, moveScale } from './reactions.mjs';
import { visualProfileFor } from './archetypes.mjs';
import { makeWorldGun } from '../weapons/Viewmodel.js';
import { assignSquadRoles, selectBestCover, computeFlankTarget, checkGrenadeThreat, stepTacticalState } from '../ai/tacticalAI.mjs';
import { BOSS_DEF, createBossState, applyBossDamage, stepBossAbility } from '../ai/bossSystem.mjs';

const SKIN_TONES = [0x9a6a52, 0x6e4836, 0xc89474, 0x4c3226, 0xae7a5e, 0x82573f];
const EYES = ['#4a3420', '#2e4a5a', '#3a3a24', '#22160e', '#4a5a3a'];
const HAIR = [0x15110e, 0x2a1c12, 0x0c0b0a, 0x4a3422, 0x5a5550];
const LOOKS = {
  civil: [
    { top: 0x3a3e44, pants: 0x2a2c30 }, { top: 0x4a3a2c, pants: 0x22262c, leather: true },
    { top: 0x2c3a34, pants: 0x1c1e22 }, { top: 0x5a2a2a, pants: 0x2a2c34 },
  ],
  crew: [{ top: 0x1a1e22, pants: 0x16181c, vest: true, accent: 0x3ee0ff, hair: 'buzz' }],
  security: [{ top: 0x1a2430, pants: 0x12181e, vest: true, accent: 0x33404c, hair: 'buzz', helmet: true }],
  street: [{ top: 0x241820, pants: 0x1a1418, hood: true, accent: 0xff2d6a, mask: true }, { top: 0x18181e, pants: 0x14141a, hood: true, accent: 0xff2d6a }],
  heavy: [{ top: 0x2a1c14, pants: 0x141210, vest: true, accent: 0xffb35a, hair: 'buzz', helmet: true }],
  dummy: [{ top: 0x6a5a40, pants: 0x5a4a38, hair: 'none', skin: 0xc2b280, dummy: true }],
};
let seq = 0;

const damp = (a, b, k, dt) => {
  let d = b - a;
  if (Math.abs(d) > Math.PI && k > 0 && Math.abs(a) < 50 && Math.abs(b) < 50) d = Math.atan2(Math.sin(d), Math.cos(d));
  return a + d * (1 - Math.exp(-k * dt));
};

let _blobTex = null;
function blobTexture() {
  if (_blobTex) return _blobTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grd.addColorStop(0, 'rgba(0,0,0,0.85)');
  grd.addColorStop(0.5, 'rgba(0,0,0,0.4)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  _blobTex = new THREE.CanvasTexture(c);
  return _blobTex;
}

function attachArchetypeGear(human, vis, cheap) {
  const b = human.bones;
  const armorMat = mat(null, { color: vis.armorColor || 0x1c2026, metalness: 0.42, roughness: 0.42 });
  const pouchMat = mat(null, { color: 0x14171c, metalness: 0.15, roughness: 0.72 });
  const metalMat = mat(null, { color: 0x5c646e, metalness: 0.8, roughness: 0.28 });
  const accentMat = vis.accentColor
    ? new THREE.MeshStandardMaterial({ color: vis.accentColor, emissive: vis.accentColor, emissiveIntensity: 1.15, roughness: 0.3 })
    : null;

  // Headgear: ballistic helmet + glowing visor + comms, OR beanie, OR respirator mask
  if (vis.helmet) {
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(vis.heavyArmor ? 0.126 : 0.118, cheap ? 10 : 20, cheap ? 6 : 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      armorMat,
    );
    helm.position.set(0, 0.105, -0.008);
    b.head.add(helm);
    const visorMat = vis.visorColor
      ? new THREE.MeshStandardMaterial({ color: vis.visorColor, emissive: vis.visorColor, emissiveIntensity: 1.25, roughness: 0.15, metalness: 0.3 })
      : new THREE.MeshPhysicalMaterial({ color: 0x0a1418, metalness: 0.2, roughness: 0.08, transparent: true, opacity: 0.85 });
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(vis.heavyArmor ? 0.128 : 0.121, cheap ? 10 : 20, 6, -Math.PI * 0.3 + Math.PI / 2, Math.PI * 0.6, Math.PI * 0.37, vis.heavyArmor ? Math.PI * 0.11 : Math.PI * 0.15),
      visorMat,
    );
    visor.position.copy(helm.position);
    b.head.add(visor);
    if (!cheap) {
      // Side comms earpieces
      const earL = boxMesh(0.022, 0.055, 0.052, pouchMat); earL.position.set(0.112, 0.09, -0.005);
      const earR = boxMesh(0.022, 0.055, 0.052, pouchMat); earR.position.set(-0.112, 0.09, -0.005);
      b.head.add(earL, earR);
    }
    if (vis.heavyArmor) {
      // Heavy ballistic faceplate chin guard
      const chin = boxMesh(0.155, 0.078, 0.09, armorMat);
      chin.position.set(0, 0.05, 0.058);
      b.head.add(chin);
    }
  } else if (vis.beanie) {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.106, cheap ? 10 : 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
      pouchMat,
    );
    cap.position.set(0, 0.11, -0.01);
    b.head.add(cap);
  }
  if (vis.mask && !vis.heavyArmor) {
    const mask = new THREE.Mesh(
      new THREE.SphereGeometry(0.094, cheap ? 10 : 16, 8, Math.PI * 0.1, Math.PI * 0.8, Math.PI * 0.55, Math.PI * 0.3),
      pouchMat,
    );
    mask.position.set(0, 0.074, 0.022);
    b.head.add(mask);
  }

  // Torso: tactical plate carrier + mag pouches, heavy juggernaut armor, or recon sling rig
  if (vis.plateCarrier) {
    const front = boxMesh(vis.heavyArmor ? 0.3 : 0.25, vis.heavyArmor ? 0.32 : 0.27, vis.heavyArmor ? 0.08 : 0.055, armorMat);
    front.position.set(0, 0.03, 0.115);
    const back = boxMesh(vis.heavyArmor ? 0.29 : 0.24, vis.heavyArmor ? 0.31 : 0.26, vis.heavyArmor ? 0.075 : 0.05, armorMat);
    back.position.set(0, 0.03, -0.115);
    b.chest.add(front, back);
    // 3 tactical magazine pouches on chest
    for (let k = -1; k <= 1; k++) {
      const pouch = boxMesh(0.055, 0.095, 0.036, pouchMat);
      pouch.position.set(k * 0.068, -0.03, 0.155);
      b.chest.add(pouch);
    }
    if (accentMat) {
      const stripe = boxMesh(0.18, 0.016, 0.01, accentMat);
      stripe.position.set(0, 0.11, 0.155);
      b.chest.add(stripe);
    }
    if (vis.heavyArmor) {
      // Heavy ballistic collar guard + back ammo pack
      const collar = boxMesh(0.24, 0.065, 0.18, armorMat);
      collar.position.set(0, 0.19, 0);
      const pack = boxMesh(0.22, 0.24, 0.11, pouchMat);
      pack.position.set(0, 0.04, -0.175);
      b.chest.add(collar, pack);
    }
    if (vis.bossRig) {
      // Glowing chest reactor weak-point core + shoulder shock-grenade launcher pod
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xff6a2b, emissive: 0xff4418, emissiveIntensity: 2.2, roughness: 0.2, metalness: 0.3,
      });
      const coreRing = boxMesh(0.11, 0.11, 0.032, metalMat);
      coreRing.position.set(0, 0.05, 0.158);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 12), coreMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(0, 0.05, 0.168);
      const pod = boxMesh(0.11, 0.14, 0.22, metalMat);
      pod.position.set(0.19, 0.24, -0.02);
      const podTip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 10), coreMat);
      podTip.rotation.x = Math.PI / 2;
      podTip.position.set(0.19, 0.24, 0.1);
      b.chest.add(coreRing, core, pod, podTip);
      human.root.userData.bossCoreMat = coreMat;
      human.root.userData.bossAccentMat = accentMat;
    }
  } else if (vis.slingRig) {
    const strap = boxMesh(0.05, 0.34, 0.22, pouchMat);
    strap.position.set(0, 0.02, 0);
    strap.rotation.z = 0.58;
    b.chest.add(strap);
    if (accentMat) {
      const tag = boxMesh(0.045, 0.018, 0.02, accentMat);
      tag.position.set(0.06, 0.06, 0.125);
      b.chest.add(tag);
    }
  }

  // Articulated shoulder pauldrons (Enforcer / Heavy)
  if (vis.pauldrons) {
    const pw = vis.heavyArmor ? 0.145 : 0.11;
    const ph = vis.heavyArmor ? 0.15 : 0.115;
    const pL = boxMesh(pw, ph, pw * 1.15, armorMat); pL.position.set(0.035, -0.04, 0);
    const pR = boxMesh(pw, ph, pw * 1.15, armorMat); pR.position.set(-0.035, -0.04, 0);
    b.upperArmL.add(pL);
    b.upperArmR.add(pR);
    if (accentMat && !cheap) {
      const sL = boxMesh(0.012, 0.08, 0.08, accentMat); sL.position.set(pw * 0.52, -0.04, 0);
      const sR = boxMesh(0.012, 0.08, 0.08, accentMat); sR.position.set(-pw * 0.52, -0.04, 0);
      b.upperArmL.add(sL);
      b.upperArmR.add(sR);
    }
  }

  // Tactical utility belt & side holster on hips
  if (vis.beltHolster) {
    const belt = boxMesh(0.32, 0.048, 0.23, pouchMat);
    belt.position.set(0, -0.01, 0);
    const buckle = boxMesh(0.055, 0.052, 0.02, metalMat);
    buckle.position.set(0, -0.01, 0.118);
    const holster = boxMesh(0.045, 0.12, 0.075, pouchMat);
    holster.position.set(-0.165, -0.09, 0.02);
    b.hips.add(belt, buckle, holster);
  }

  // Protective knee pads on shins
  if (vis.kneePads && !cheap) {
    const kL = boxMesh(0.09, 0.1, 0.055, armorMat); kL.position.set(0, -0.02, 0.065);
    const kR = boxMesh(0.09, 0.1, 0.055, armorMat); kR.position.set(0, -0.02, 0.065);
    b.shinL.add(kL);
    b.shinR.add(kR);
  }

  // World-space weapon held in right hand (with muzzle anchor at barrel tip)
  let muzzleNode = null;
  if (vis.weapon) {
    const gun = makeWorldGun(vis.weapon);
    gun.position.set(0, -0.085, 0.12);
    gun.rotation.x = Math.PI / 2;
    b.handR.add(gun);
    muzzleNode = gun.getObjectByName('muzzle');
  }
  return muzzleNode;
}

export class NPCSystem {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.bossHazards = [];
    this._roleTimer = 0;
    this.group = new THREE.Group();
    game.scene.add(this.group);
  }

  activeBoss() {
    for (const n of this.list) if (n.isBoss && n.alive) return n;
    return null;
  }

  spawnBoss(x, z, opts = {}) {
    const boss = this.spawn({
      type: 'heavy',
      key: 'boss',
      x, z,
      yaw: opts.yaw || 0,
      hostile: true,
      hunt: true,
      hp: opts.hp || BOSS_DEF.maxHp,
      speed: 2.05,
      dmg: 1.35,
      tag: opts.tag || 'boss',
      noHeat: true,
      fireDelay: 0.72,
    });
    boss.isBoss = true;
    boss.bossState = createBossState(opts.hp || BOSS_DEF.maxHp);
    boss.baseScale = boss.mesh.scale.x;
    // Crimson laser lock-on telegraph beam for Phase III sweep
    const lGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
    const lMat = new THREE.LineBasicMaterial({ color: 0xff143c, transparent: true, opacity: 0.92 });
    const laser = new THREE.Line(lGeo, lMat);
    laser.visible = false;
    this.game.scene.add(laser);
    boss.laserLine = laser;
    return boss;
  }

  spawnAll() {
    for (const s of this.game.world.spawns.npc) this.spawn(s);
  }

  spawn(s) {
    const i = seq++;
    const looks = LOOKS[s.type] || LOOKS.civil;
    const look = looks[i % looks.length];
    const cheap = (this.game.qualityProfile?.charDetail ?? 1) === 0;
    const human = makeHuman({
      ...look,
      skin: look.skin ?? SKIN_TONES[(i * 7 + 3) % SKIN_TONES.length],
      eyes: EYES[i % EYES.length],
      hairColor: HAIR[(i * 3) % HAIR.length],
      hair: look.hair ?? ['short', 'buzz', 'long', 'short'][i % 4],
      stubble: i % 3 === 0 ? 0.8 : 0,
      seed: i + 1,
      build: 0.94 + ((i * 37) % 13) / 100,
      face: { nose: 0.8 + ((i * 13) % 5) / 10, jaw: 0.9 + ((i * 7) % 4) / 10, cheek: 0.8 + ((i * 11) % 5) / 10 },
      cheap,
    });
    const root = human.root;
    const vis = visualProfileFor(s);
    const scale = (vis.scale || 0.96) + ((i * 29) % 7) / 100;
    root.scale.setScalar(scale);
    const headBone = human.bones.head;
    const muzzleNode = attachArchetypeGear(human, vis, cheap);
    root.traverse((o) => { if (o.isMesh) o.castShadow = !cheap || o.name === 'body-top'; });
    root.position.set(s.x, this.game.world.collision.floorY(s.x, s.z, 2), s.z);
    root.rotation.y = s.yaw || 0;
    this.group.add(root);

    // contact shadow under the feet (all presets)
    const blob = new THREE.Mesh(this._blobGeo || (this._blobGeo = new THREE.CircleGeometry(0.42, 18)), this._blobMat || (this._blobMat = new THREE.MeshBasicMaterial({
      map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.75,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    })));
    blob.rotation.x = -Math.PI / 2;
    this.group.add(blob);

    const anim = new HumanAnimator(human, i * 1.7 + 0.3);
    const npc = {
      mesh: root, type: s.type, dummy: !!s.dummy, hostile: !!s.hostile, guard: !!s.guard,
      wander: !!s.wander, hp: s.hp ?? (s.dummy ? 40 : s.type === 'crew' ? 70 : s.type === 'heavy' ? 280 : 50),
      // v2.1 mode fields: tag (wave / contract), chase without line of sight, speed and damage multipliers.
      tag: s.tag || null, key: s.key || s.type, hunt: !!s.hunt, speed: s.speed ?? 2.35, dmg: s.dmg ?? 1,
      noHeat: !!s.noHeat, deadT: 0, fireDelay: s.fireDelay ?? 1, staggerT: 0, suppress: 0,
      alive: true, state: 'idle', t: Math.random() * 10, aim: 0,
      origin: new THREE.Vector3(s.x, 0, s.z), vel: new THREE.Vector3(),
      yaw: s.yaw || 0, cooldown: 0, head: headBone, human, anim, blob, muzzleNode,
      last: new THREE.Vector3(s.x, 0, s.z), frame: i,
      baseScale: scale, maxHp: s.hp ?? (s.dummy ? 40 : s.type === 'crew' ? 70 : s.type === 'heavy' ? 280 : 50),
      tacRole: 'suppressor', tacState: 'advance', tacTimer: 0.6 + (i % 5) * 0.2,
      coverSpot: null, crouchK: 0, isBoss: false, bossState: null, laserLine: null,
    };
    this.list.push(npc);
    return npc;
  }

  spawnSecurity(x, z) {
    return this.spawn({ type: 'security', x, z, yaw: 0, hostile: true, guard: true });
  }

  rayHit(origin, dir, max) {
    let best = null;
    for (const n of this.list) {
      if (!n.alive) continue;
      const to = n.mesh.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(origin);
      const t = to.dot(dir);
      if (t < 0.2 || t > max) continue;
      const closest = origin.clone().addScaledVector(dir, t);
      const centerY = n.isBoss ? 1.45 : 1.1;
      const hitRad = n.isBoss ? 0.68 : 0.45;
      const dist = closest.distanceTo(n.mesh.position.clone().add(new THREE.Vector3(0, centerY, 0)));
      if (dist < hitRad && (!best || t < best.t)) {
        const relY = closest.y - n.mesh.position.y;
        const head = n.isBoss ? (relY > 1.82 || (relY > 1.25 && relY < 1.56 && dist < 0.34)) : (relY > 1.42);
        best = { npc: n, t, point: closest, head, normal: dir.clone().negate() };
      }
    }
    return best;
  }

  /** Returns 'kill' | 'hit' | null so callers can show kill feedback. */
  hurt(n, dmg, head, cause = 'gun') {
    if (!n.alive) return null;
    if (n.isBoss && n.bossState) {
      const br = applyBossDamage(n.bossState, dmg, !!head);
      n.hp = n.bossState.hp;
      if (br.phaseChanged) {
        const ph = BOSS_DEF.phases[br.newPhase - 1];
        this.game.hud.notify('WARDEN KRAUSE · PHASE ' + ph.roman + ' — ' + ph.label);
        this.game.hud.callout('BOSS PHASE ' + ph.roman + ' · ' + ph.label);
        this.game.audio?.heat(3);
        const coreMat = n.mesh.userData.bossCoreMat;
        if (coreMat) {
          coreMat.color.setHex(ph.visorColor);
          coreMat.emissive.setHex(ph.visorColor);
          coreMat.emissiveIntensity = br.newPhase === 3 ? 3.5 : 2.6;
        }
      }
      if (br.defeated) {
        if (n.laserLine) { this.game.scene.remove(n.laserLine); n.laserLine = null; }
        this.game.hud.notify('WARDEN KRAUSE DEFEATED · +' + BOSS_DEF.rewardScore + ' SCORE · +' + BOSS_DEF.rewardCredits + ' CR');
        if (this.game.director?.stats) this.game.director.stats.score += BOSS_DEF.rewardScore;
        if (this.game.profile) this.game.profile.credits = (this.game.profile.credits || 0) + BOSS_DEF.rewardCredits;
      }
    } else {
      n.hp -= dmg;
    }
    n.hostile = n.type !== 'civil' && n.type !== 'dummy';
    if (!n.noHeat && (n.type === 'civil' || n.type === 'street')) this.game.heat.add(1);
    this.game.director?.onHurt(n, dmg, head);
    const dir = this.game.camera.getWorldDirection(new THREE.Vector3());
    n.anim.hitReact(dir, Math.min(1.6, dmg / 25), head);
    // Behavioural reaction (reactions.mjs): heavy hits stagger and interrupt
    // the trigger, sustained fire suppresses aim, rate and accuracy.
    const reaction = flinchFor({ dmg, head, type: n.type, cause });
    n.staggerT = Math.max(n.staggerT || 0, reaction.stagger);
    n.suppress = suppressStep(n.suppress || 0, 0, reaction.suppress);
    if (reaction.interrupt) n.cooldown = Math.max(n.cooldown, reaction.stagger + 0.25);
    if (n.hp <= 0) {
      n.alive = false;
      n.mesh.userData.yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), n.yaw);
      n.mesh.userData.floorY = n.mesh.position.y;
      n.anim.die(dir, head);
      this.game.hud.kill(`${n.dummy ? 'TARGET' : n.type.toUpperCase()}${head ? '  HS' : ''}`);
      this.game.audio?.kill();
      this.game.story?.onKill(n);
      this.game.director?.onKill(n, head, cause);
      return 'kill';
    }
    return 'hit';
  }

  /** Removes an NPC from the scene for good (mode cleanup, dead wave bodies). */
  despawn(n) {
    if (n.laserLine) { this.game.scene.remove(n.laserLine); n.laserLine = null; }
    this.group.remove(n.mesh, n.blob);
    n.alive = false;
    n.gone = true;
    const i = this.list.indexOf(n);
    if (i >= 0) this.list.splice(i, 1);
  }

  removeWhere(fn) {
    for (const n of [...this.list]) if (fn(n)) this.despawn(n);
  }

  aliveTagged(tag) {
    let c = 0;
    for (const n of this.list) if (n.alive && n.tag === tag) c++;
    return c;
  }

  update(dt) {
    const player = this.game.player.pos;
    const eye = this.game.player.eyePos;
    const cam = this.game.camera.position;
    this._frame = (this._frame || 0) + 1;
    this._roleTimer = (this._roleTimer || 0) - dt;
    if (this._roleTimer <= 0) {
      this._roleTimer = 1.25;
      assignSquadRoles(this.list);
    }
    this._updateBossHazards(dt);
    for (const n of this.list) {
      n.t += dt;
      const camDist = n.mesh.position.distanceTo(cam);
      // animation LOD: every frame up close, every 2nd / 4th frame further out
      const every = camDist < 22 ? 1 : camDist < 45 ? 2 : 4;
      n.animDt = (n.animDt || 0) + dt;
      if ((this._frame + n.frame) % every === 0) {
        n.anim.update(n.animDt, this.game.settings.motion);
        n.animDt = 0;
      }
      n.blob.position.set(n.mesh.position.x, (n.mesh.userData.floorY ?? n.mesh.position.y) + 0.03, n.mesh.position.z);
      if (!n.alive) {
        n.blob.material.opacity = 0.75;
        // Wave bodies clear after 7 s so long BLACKOUT runs don't pile up skinned meshes.
        if (n.tag === 'wave') {
          n.deadT += dt;
          if (n.deadT > 7) this.despawn(n);
        }
        continue;
      }
      const toP = player.clone().sub(n.mesh.position);
      const dist = toP.length();
      n.staggerT = Math.max(0, (n.staggerT || 0) - dt);
      n.suppress = suppressStep(n.suppress || 0, dt);
      const reactMove = moveScale(n.staggerT, n.suppress);
      n.mesh.rotation.y = damp(n.mesh.rotation.y, n.yaw, 6, dt);

      if (n.wander && dist > 2.4) {
        n.yaw += Math.sin(n.t * 0.3) * dt * 0.6;
        n.mesh.position.x += Math.sin(n.yaw) * dt * 0.85;
        n.mesh.position.z += Math.cos(n.yaw) * dt * 0.85;
        n.mesh.position.y = this.game.world.collision.floorY(n.mesh.position.x, n.mesh.position.z, n.mesh.position.y + 1);
        this.game.world.collision.resolve(n.mesh.position, 0.28, 1.6, 0.35);
        if (n.mesh.position.distanceTo(n.origin) > 12) {
          n.mesh.position.lerp(n.origin, dt * 0.2);
        }
      } else if (dist < 2.2 && n.wander) {
        n.mesh.position.addScaledVector(toP.setY(0).normalize(), -dt * 1.4);
        this.game.world.collision.resolve(n.mesh.position, 0.28, 1.6, 0.35);
      }

      n.anim.lookTarget = dist < 16 ? eye : null;

      const aware = n.hostile || (n.guard && this.game.heat.level >= 1);
      // v2.6.0 Tactical AI: cover selection, peek-fire, flanking arcs & KNOT FRAG evasion
      let allowFire = true;
      let targetCrouch = 0;
      const isCombatant = aware && n.type !== 'civil' && n.type !== 'dummy';
      if (isCombatant && dist < 48) {
        const threat = checkGrenadeThreat(n.mesh.position, this.game.grenades?.list);
        const obstacles = this.game.world?.cover || [];
        if (!n.coverSpot && obstacles.length && !n.isBoss) {
          const occ = this.list.filter((o) => o !== n && o.alive && o.coverSpot).map((o) => o.coverSpot);
          n.coverSpot = selectBestCover(n.mesh.position, player, obstacles, occ);
        }
        const atCover = !!(n.coverSpot && Math.hypot(n.mesh.position.x - n.coverSpot.x, n.mesh.position.z - n.coverSpot.z) < 1.35);
        const tac = stepTacticalState({
          state: n.tacState,
          timer: n.tacTimer,
          role: n.tacRole || 'suppressor',
          dist,
          hpRatio: n.hp / Math.max(1, n.maxHp || 100),
          suppress: n.suppress || 0,
          hasCover: !!n.coverSpot,
          atCover,
          grenadeThreat: threat.evade,
        }, dt);
        n.tacState = tac.state;
        n.tacTimer = tac.timer;
        allowFire = tac.allowFire;
        targetCrouch = tac.crouched ? 1 : 0;
        if (tac.callout && dist < 34) this.game.hud?.callout?.(tac.callout);

        if (reactMove > 0) {
          let moveX = 0, moveZ = 0, spdMult = 1;
          if (tac.state === 'evade' && threat.evade) {
            moveX = threat.dirX; moveZ = threat.dirZ; spdMult = 1.35;
            n.coverSpot = null;
          } else if (tac.state === 'seek_cover' && n.coverSpot) {
            const cdx = n.coverSpot.x - n.mesh.position.x;
            const cdz = n.coverSpot.z - n.mesh.position.z;
            const cl = Math.hypot(cdx, cdz) || 1;
            if (cl > 0.6) { moveX = cdx / cl; moveZ = cdz / cl; spdMult = 1.15; }
          } else if (tac.state === 'peek_fire' && n.coverSpot) {
            const pdx = n.coverSpot.peekX - n.mesh.position.x;
            const pdz = n.coverSpot.peekZ - n.mesh.position.z;
            const pl = Math.hypot(pdx, pdz) || 1;
            if (pl > 0.4) { moveX = pdx / pl; moveZ = pdz / pl; spdMult = 0.85; }
          } else if (tac.state === 'flank') {
            const side = n.tacRole === 'flanker_left' ? -1 : 1;
            const ft = computeFlankTarget(n.mesh.position, player, side, Math.max(8, Math.min(15, dist * 0.85)));
            const fdx = ft.x - n.mesh.position.x;
            const fdz = ft.z - n.mesh.position.z;
            const fl = Math.hypot(fdx, fdz) || 1;
            moveX = fdx / fl; moveZ = fdz / fl; spdMult = 1.12;
          } else if ((n.hunt || dist > 7.5) && dist > 6) {
            const yaw = Math.atan2(toP.x, toP.z);
            moveX = Math.sin(yaw); moveZ = Math.cos(yaw);
          }
          if (moveX || moveZ) {
            const phaseSpd = n.isBoss && n.bossState ? BOSS_DEF.phases[n.bossState.phase - 1].speedScale : 1;
            n.yaw = Math.atan2(moveX, moveZ);
            n.mesh.position.x += moveX * dt * n.speed * spdMult * phaseSpd * reactMove;
            n.mesh.position.z += moveZ * dt * n.speed * spdMult * phaseSpd * reactMove;
            n.mesh.position.y = this.game.world.collision.floorY(n.mesh.position.x, n.mesh.position.z, n.mesh.position.y + 1);
            this.game.world.collision.resolve(n.mesh.position, 0.28, 1.6, 0.35);
          }
        }
      }
      // Smooth duck-in-cover posture
      n.crouchK = damp(n.crouchK || 0, targetCrouch, 8, dt);
      const bs = n.baseScale || 1;
      n.mesh.scale.set(bs, bs * (1 - 0.22 * n.crouchK), bs);

      // v2.6.0 Boss Phase II/III special abilities (flankers, shock barrage, laser sweep)
      if (n.isBoss && n.bossState && n.bossState.alive) {
        const act = stepBossAbility(n.bossState, dt, dist);
        if (act.callFlankers) {
          this.game.hud?.callout?.('WARDEN CALLS FLANKING SQUAD');
          for (const side of [-1, 1]) {
            const ft = computeFlankTarget(n.mesh.position, player, side, 13);
            this.spawn({ type: 'security', key: 'security', x: ft.x, z: ft.z, hostile: true, hunt: true, hp: 95, speed: 2.6, dmg: 0.9, tag: n.tag, noHeat: true, fireDelay: 1.5 });
          }
        }
        if (act.launchBarrage) {
          this._spawnBossShockRing(player.clone());
          this.game.hud?.callout?.('SHOCK BARRAGE — SLIDE CLEAR!');
        }
        if (n.laserLine) {
          const showLaser = n.bossState.laserState === 'telegraph' || n.bossState.laserState === 'sweep';
          n.laserLine.visible = showLaser;
          if (showLaser) {
            const orig = new THREE.Vector3();
            if (n.muzzleNode) n.muzzleNode.getWorldPosition(orig);
            else orig.copy(n.mesh.position).add(new THREE.Vector3(0, 1.8, 0));
            const posAttr = n.laserLine.geometry.attributes.position;
            posAttr.setXYZ(0, orig.x, orig.y, orig.z);
            posAttr.setXYZ(1, eye.x, eye.y - 0.25, eye.z);
            posAttr.needsUpdate = true;
            if (act.laserAction === 'telegraph_start') this.game.hud?.callout?.('⚠ BOSS LASER LOCK — TAKE COVER!');
            if (act.laserAction === 'sweep_fire') {
              n.cooldown -= dt * 2.4;
            }
          }
        }
      }

      let aiming = false;
      if (aware && dist < 42 && allowFire) {
        const dir = eye.clone().sub(n.mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0))).normalize();
        const blocked = this.game.world.collision.raycast(
          n.mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0)), dir, dist - 0.5,
        );
        if (!blocked) {
          aiming = n.type !== 'civil' && n.type !== 'dummy' && n.staggerT <= 0;
          n.yaw = Math.atan2(toP.x, toP.z);
          n.cooldown -= dt;
          if (n.cooldown <= 0 && dist < 32 && n.type !== 'dummy' && n.staggerT <= 0) {
            const phaseRate = n.isBoss && n.bossState ? BOSS_DEF.phases[n.bossState.phase - 1].fireRateScale : 1;
            n.cooldown = ((0.45 + Math.random() * 0.35) * (n.fireDelay || 1) * fireDelayScale(n.suppress)) / phaseRate;
            this._shootAt(n, eye);
          }
        }
      }
      n.anim.aim = damp(n.anim.aim, aiming ? aimFactor(n.suppress) : 0, 6, dt);
      // measured ground speed drives the gait (no foot sliding against the cycle)
      const moved = Math.hypot(n.mesh.position.x - n.last.x, n.mesh.position.z - n.last.z) / Math.max(dt, 1e-4);
      n.anim.speed = damp(n.anim.speed, moved, 8, dt);
      n.last.copy(n.mesh.position);
    }
  }

  _spawnBossShockRing(targetPos) {
    const r = 3.2;
    const fy = this.game.world.collision.floorY(targetPos.x, targetPos.z, targetPos.y + 1) + 0.06;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r * 0.78, r, 24),
      new THREE.MeshBasicMaterial({ color: 0xff2d4a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(targetPos.x, fy, targetPos.z);
    this.game.scene.add(ring);
    this.bossHazards.push({ mesh: ring, pos: new THREE.Vector3(targetPos.x, fy, targetPos.z), radius: r, t: 1.85, maxT: 1.85 });
  }

  _updateBossHazards(dt) {
    const pp = this.game.player.pos;
    for (let i = this.bossHazards.length - 1; i >= 0; i--) {
      const h = this.bossHazards[i];
      h.t -= dt;
      const pulse = 0.7 + 0.3 * Math.sin(h.t * 14);
      h.mesh.material.opacity = Math.max(0.2, pulse * (0.45 + 0.55 * (1 - h.t / h.maxT)));
      const s = 0.88 + 0.16 * (1 - h.t / h.maxT);
      h.mesh.scale.setScalar(s);
      if (h.t <= 0) {
        const d = Math.hypot(pp.x - h.pos.x, pp.z - h.pos.z);
        if (d < h.radius) {
          this.game.health.damage(Math.round(28 * (1 - d / (h.radius * 1.15))), null);
        }
        this.game.fx?.impact?.(h.pos, new THREE.Vector3(0, 1, 0), false);
        this.game.scene.remove(h.mesh);
        h.mesh.geometry.dispose();
        h.mesh.material.dispose();
        this.bossHazards.splice(i, 1);
      }
    }
  }

  _shootAt(n, eye) {
    if (this.game.mode !== 'play') return;
    const origin = new THREE.Vector3();
    if (n.muzzleNode) n.muzzleNode.getWorldPosition(origin);
    else origin.copy(n.mesh.position).add(new THREE.Vector3(0, 1.48, 0));
    const dir = eye.clone().sub(origin);
    const spread = spreadScale(n.suppress || 0);
    dir.x += (Math.random() - 0.5) * 0.12 * spread;
    dir.y += (Math.random() - 0.5) * 0.08 * spread;
    dir.normalize();
    n.anim?.fireKick?.();
    const end = origin.clone().addScaledVector(dir, 42);
    const calId = n.type === 'heavy' ? 'enemy_heavy' : 'enemy_smg';
    this.game.fx.enemyMuzzle(origin);
    this.game.fx.bullet(origin, end, calId, { tracer: true });
    this.game.fx.tracer(origin, end, n.type === 'heavy' ? 0xff9a3c : 0xff4060);
    this.game.audio?.gun('smg', n.mesh.position, 0.45);
    const p = this.game.player.eyePos;
    const miss = origin.clone().addScaledVector(dir, origin.distanceTo(p));
    if (miss.distanceTo(p) < 0.55) {
      this.game.health.damage((11 + Math.random() * 8) * (n.dmg || 1) * (this.game.director?.damageScale ?? 1), n);
    }
  }
}
