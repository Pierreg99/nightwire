import { graphicsConfigFor } from './graphicsV25.mjs';
import * as THREE from 'three';
import { particleBudget, impactCount } from './cine.mjs';
import { caliberFor, bulletDrop, shouldRicochet, ricochetDir } from '../weapons/ballistics.mjs';

const MUZZLE = {
  pistol: { light: 2.8, flash: 0.15 },
  smg: { light: 3.0, flash: 0.15 },
  rifle: { light: 3.8, flash: 0.19 },
  dmr: { light: 4.2, flash: 0.2 },
  shotgun: { light: 5.6, flash: 0.26 },
};
const POOL = 192;
const _up = new THREE.Vector3(0, 1, 0);
const _tmp = new THREE.Vector3();

/**
 * Pooled impact & muzzle particles: sparks (additive), blood mist, concrete grit, muzzle smoke.
 * Count per hit comes from profile.impactParticles (ULTRA 28 … MOBILE 6).
 */
class ParticlePool {
  constructor(scene, color, additive, size) {
    this.pos = new Float32Array(POOL * 3);
    this.vel = new Float32Array(POOL * 3);
    this.life = new Float32Array(POOL);
    this.max = new Float32Array(POOL);
    this.col = new Float32Array(POOL * 3);
    this.base = new THREE.Color(color);
    this.cursor = 0;
    this.alive = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      size, vertexColors: true, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      opacity: additive ? 1 : 0.78, sizeAttenuation: true, fog: true,
    }));
    this.points.frustumCulled = false;
    this.points.visible = false;
    for (let i = 0; i < POOL; i++) this.pos[i * 3 + 1] = -999;
    scene.add(this.points);
  }

  emit(point, normal, n, speed, life, spread, cap = POOL) {
    const limit = Math.min(POOL, Math.max(8, Math.floor(cap) || POOL));
    for (let k = 0; k < n; k++) {
      const i = this.cursor % limit;
      this.cursor = (i + 1) % limit;
      const r = (Math.random() - 0.5) * spread;
      const vx = normal.x + (Math.random() - 0.5) * spread;
      const vy = normal.y + Math.random() * 0.8 + r * 0.2;
      const vz = normal.z + (Math.random() - 0.5) * spread;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.pos.set([point.x + normal.x * 0.03, point.y + normal.y * 0.03, point.z + normal.z * 0.03], i * 3);
      this.vel.set([vx * s, vy * s, vz * s], i * 3);
      this.max[i] = this.life[i] = life * (0.5 + Math.random() * 0.7);
    }
    this.alive = limit;
    this.points.visible = true;
  }

  update(dt, gravity) {
    if (!this.points.visible) return;
    let any = false;
    for (let i = 0; i < POOL; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const j = i * 3;
      if (this.life[i] <= 0) {
        this.pos[j + 1] = -999;
        this.col[j] = this.col[j + 1] = this.col[j + 2] = 0;
        continue;
      }
      any = true;
      this.vel[j + 1] -= gravity * dt;
      this.vel[j] *= 0.985; this.vel[j + 2] *= 0.985;
      this.pos[j] += this.vel[j] * dt;
      this.pos[j + 1] += this.vel[j + 1] * dt;
      this.pos[j + 2] += this.vel[j + 2] * dt;
      const f = this.life[i] / this.max[i];
      this.col[j] = this.base.r * f; this.col[j + 1] = this.base.g * f * f; this.col[j + 2] = this.base.b * f * f;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    if (!any) this.points.visible = false;
  }
}

export class CombatFX {
  constructor(game) {
    this.game = game;
    this.tracers = [];
    this.bullets = [];
    this.decals = [];
    this.casings = [];
    this.enemyFlashes = [];

    this.decalGeo = new THREE.CircleGeometry(0.075, 8);
    this.decalMatFlesh = new THREE.MeshBasicMaterial({
      color: 0x6a1020, transparent: true, opacity: 0.85, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2,
    });
    this.decalMatWorld = new THREE.MeshBasicMaterial({
      map: game.textures?.scorchDecal || null,
      color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2,
    });
    this.muzzleLight = new THREE.PointLight(0xffcc88, 0, 5, 2);
    // Stays visible: toggling .visible on a light changes the light count and recompiles every
    // lit shader on the next frame (a visible hitch on the first shot). Intensity 0 is free.
    this.muzzleLight.visible = true;
    game.camera.add(this.muzzleLight);
    this.muzzleLight.position.set(0.15, -0.1, -0.6);
    this.muzzleT = 0;
    this.tracerMat = new THREE.LineBasicMaterial({ color: 0xffd0a0, transparent: true, opacity: 0.72 });

    // Shared 3D flying bullet core + jacket geometry (unit cylinder along +Y, oriented along flight dir)
    this.bulletCoreGeo = new THREE.CylinderGeometry(0.5, 1.0, 1.0, 6);
    this.bulletGlowGeo = new THREE.CylinderGeometry(1.1, 1.8, 1.0, 6);

    const flash = document.createElement('canvas');
    flash.width = flash.height = 64;
    const g = flash.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, '#fff6d8');
    grd.addColorStop(0.25, '#ffaa55');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    this.flashTex = new THREE.CanvasTexture(flash);
    this.flashSpr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.flashTex,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }));
    this.flashSpr.scale.set(0.18, 0.18, 1);
    this.flashSpr.visible = false;
    game.camera.add(this.flashSpr);
    this.flashSpr.position.set(0.12, -0.16, -0.72);
    // v2.5 volumetric muzzle flash cone
    const coneGeo = new THREE.ConeGeometry(0.055, 0.24, 8, 1, true);
    coneGeo.rotateX(-Math.PI / 2);
    this.flashCone = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({
      color: 0xffc878, transparent: true, opacity: 0.45, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    this.flashCone.position.set(0.12, -0.16, -0.84);
    this.flashCone.visible = false;
    game.camera.add(this.flashCone);

    this.casingGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.028, 6);
    this.shellGeo = new THREE.CylinderGeometry(0.0095, 0.0095, 0.056, 7);
    this.casingMat = new THREE.MeshStandardMaterial({ color: 0xd4a644, metalness: 0.88, roughness: 0.25 });
    this.shellMat = new THREE.MeshStandardMaterial({ color: 0xb82424, metalness: 0.18, roughness: 0.55 });

    this.sparks = new ParticlePool(game.scene, 0xffb868, true, 0.05);
    this.blood = new ParticlePool(game.scene, 0x8a1426, false, 0.045);
    this.grit = new ParticlePool(game.scene, 0x7a7874, false, 0.038);
    this.smoke = new ParticlePool(game.scene, 0x8c9aa8, false, 0.075);
    this.flashBase = 0.14;
  }

  muzzle(cam, type = 'rifle', silent = false, def = null, muzzleWorldPos = null) {
    const m = MUZZLE[type] || MUZZLE.rifle;
    const scale = (this.game.qualityProfile?.muzzle ?? 1) * (silent ? 0.2 : 1);
    this.muzzleT = this.muzzleDur = type === 'shotgun' ? 0.065 : 0.045;
    this.muzzlePeak = m.light * scale;
    this.muzzleLight.intensity = this.muzzlePeak;
    this.muzzleLight.distance = silent ? 2 : 6.5;
    this.flashBase = m.flash * (silent ? 0.4 : 1);
    this.flashSpr.visible = true;
    this.flashSpr.material.rotation = Math.random() * Math.PI;
    const cfg = graphicsConfigFor(this.game.qualityProfile);
    if (this.flashCone) {
      this.flashCone.visible = !silent && cfg.muzzleCone && !this.game.settings.reducedFx;
      this.flashCone.rotation.z = Math.random() * Math.PI * 2;
    }
    this._eject(def);
    // Subtle muzzle smoke wisp
    if (muzzleWorldPos && !this.game.settings.reducedFx) {
      const cap = particleBudget(this.game.qualityProfile, false);
      this.smoke.emit(muzzleWorldPos, _up, silent ? 1 : 3, 0.55, 0.42, 0.5, cap);
    }
  }

  /** Brief world-space flash sprite at an enemy gun's actual barrel tip. */
  enemyMuzzle(pos) {
    if (this.game.settings.reducedFx) return;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.flashTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.9,
    }));
    spr.position.copy(pos);
    spr.scale.setScalar(0.28 + Math.random() * 0.12);
    spr.material.rotation = Math.random() * Math.PI;
    this.game.scene.add(spr);
    this.enemyFlashes.push({ spr, t: 0.055 });
  }

  _eject(def = null) {
    if (this.game.settings.reducedFx) return;
    const cal = caliberFor(def);
    const isShell = !!cal.casing?.isShell;
    const m = new THREE.Mesh(isShell ? this.shellGeo : this.casingGeo, isShell ? this.shellMat : this.casingMat);
    if (!isShell && cal.casing?.length) {
      m.scale.set(cal.casing.radius / 0.0055, cal.casing.length / 0.028, cal.casing.radius / 0.0055);
    }
    this.game.camera.getWorldPosition(m.position);
    const right = new THREE.Vector3(1, 0.35, -0.15).applyQuaternion(this.game.camera.quaternion);
    m.position.addScaledVector(right, 0.2);
    const vel = right.multiplyScalar(2.3 + Math.random() * 0.9);
    vel.y += 1.55 + Math.random() * 0.35;
    this.game.scene.add(m);
    const spin = new THREE.Vector3(11 + Math.random() * 8, 6 + Math.random() * 8, 9 + Math.random() * 8);
    this.casings.push({ mesh: m, vel, spin, t: 0.9, bounces: 0 });
    const casingCap = Math.max(6, Math.round(particleBudget(this.game.qualityProfile, false) / 8));
    while (this.casings.length > casingCap) {
      const old = this.casings.shift();
      this.game.scene.remove(old.mesh);
    }
  }

  /**
   * Physical flying 3D glowing bullet projectile with caliber velocity, color,
   * thickness and subtle parabolic drop along its flight path.
   */
  bullet(start, end, defOrId, { tracer = true } = {}) {
    const cal = caliberFor(defOrId);
    const delta = end.clone().sub(start);
    const dist = delta.length();
    if (dist < 0.3) return;
    const dir = delta.clone().divideScalar(dist);
    const grp = new THREE.Group();

    const len = Math.min(dist * 0.65, cal.length * (tracer ? 1.15 : 0.45));
    const rad = cal.radius * (tracer ? 1.0 : 0.55);
    const coreMat = new THREE.MeshBasicMaterial({
      color: cal.coreColor, transparent: true, opacity: tracer ? 0.98 : 0.45,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const core = new THREE.Mesh(this.bulletCoreGeo, coreMat);
    core.scale.set(rad, len, rad);
    grp.add(core);

    let glowMat = null;
    if (tracer) {
      glowMat = new THREE.MeshBasicMaterial({
        color: cal.glowColor, transparent: true, opacity: 0.65,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const glow = new THREE.Mesh(this.bulletGlowGeo, glowMat);
      glow.scale.set(rad * 2.1, len * 1.15, rad * 2.1);
      grp.add(glow);
    }

    grp.position.copy(start);
    grp.quaternion.setFromUnitVectors(_up, dir);
    this.game.scene.add(grp);

    const dur = Math.max(0.035, Math.min(0.45, dist / Math.max(40, cal.velocity)));
    this.bullets.push({
      grp, start: start.clone(), end: end.clone(), dir, dist, dur, elapsed: 0,
      drop: Math.min(0.45, bulletDrop(dist, cal)), coreMat, glowMat,
    });
    const maxBullets = Math.max(12, Math.round(particleBudget(this.game.qualityProfile, this.game.settings.reducedFx) / 3));
    while (this.bullets.length > maxBullets) {
      const old = this.bullets.shift();
      this.game.scene.remove(old.grp);
      old.coreMat.dispose();
      old.glowMat?.dispose();
    }
  }

  /** Optional ricochet streak bouncing off hard surfaces. */
  maybeRicochet(point, dir, normal, defOrId, flesh = false) {
    if (this.game.settings.reducedFx || !shouldRicochet(Math.random(), defOrId, flesh)) return;
    const rd = ricochetDir(dir, normal);
    const end = point.clone().add(new THREE.Vector3(rd.x, rd.y, rd.z).multiplyScalar(4.5 + Math.random() * 4));
    this.bullet(point, end, defOrId, { tracer: true });
    const cap = particleBudget(this.game.qualityProfile, false);
    this.sparks.emit(point, normal, 8, 6.2, 0.28, 1.35, cap);
  }

  tracer(a, b, color = 0xffd0a0) {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
    const mat = this.tracerMat.clone();
    mat.color.setHex(color);
    const line = new THREE.Line(geo, mat);
    this.game.scene.add(line);
    this.tracers.push({ line, t: 0.065 });
  }

  /** Hit feedback in the world: metallic sparks + grit on walls, dark mist on bodies. */
  impact(point, normal, flesh) {
    const g = this.game;
    const n = impactCount(g.qualityProfile, g.settings.reducedFx);
    const cap = particleBudget(g.qualityProfile, g.settings.reducedFx);
    if (flesh) this.blood.emit(point, normal, Math.ceil(n * 0.65), 1.7, 0.45, 1.4, cap);
    else {
      this.sparks.emit(point, normal, n, 4.6, 0.34, 1.25, cap);
      this.grit.emit(point, normal, Math.ceil(n * 0.4), 1.4, 0.55, 0.95, cap);
    }
  }

  decal(point, normal, flesh) {
    const m = new THREE.Mesh(this.decalGeo, flesh ? this.decalMatFlesh : this.decalMatWorld);
    m.position.copy(point).addScaledVector(normal, 0.02);
    m.lookAt(point.clone().add(normal));
    m.rotateZ(Math.random() * Math.PI * 2);
    this.game.scene.add(m);
    this.decals.push(m);
    const maxDecals = graphicsConfigFor(this.game.qualityProfile).decalPool;
    while (this.decals.length > maxDecals) {
      const old = this.decals.shift();
      this.game.scene.remove(old);
    }
  }

  update(dt) {
    this.sparks.update(dt, 9);
    this.blood.update(dt, 7);
    this.grit.update(dt, 11);
    this.smoke.update(dt, -1.2);
    this.muzzleT -= dt;
    if (this.muzzleT <= 0) {
      this.muzzleLight.intensity = 0;
      this.muzzleLight.visible = true;
      this.flashSpr.visible = false;
      if (this.flashCone) this.flashCone.visible = false;
    } else {
      const k = this.muzzleT / (this.muzzleDur || 0.045);
      this.muzzleLight.intensity = (this.muzzlePeak || 0) * k * k;
      this.flashSpr.scale.setScalar(this.flashBase * (0.55 + 0.45 * k));
      this.flashSpr.material.opacity = 0.35 + 0.65 * k;
      if (this.flashCone && this.flashCone.visible) {
        this.flashCone.material.opacity = 0.42 * k;
        this.flashCone.scale.set(0.75 + 0.35 * k, 0.75 + 0.35 * k, 0.8 + 0.45 * k);
      }
    }
    for (let i = this.enemyFlashes.length - 1; i >= 0; i--) {
      const f = this.enemyFlashes[i];
      f.t -= dt;
      f.spr.material.opacity = Math.max(0, f.t / 0.055);
      if (f.t <= 0) {
        this.game.scene.remove(f.spr);
        f.spr.material.dispose();
        this.enemyFlashes.splice(i, 1);
      }
    }
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.elapsed += dt;
      const p = b.elapsed / b.dur;
      if (p >= 1) {
        this.game.scene.remove(b.grp);
        b.coreMat.dispose();
        b.glowMat?.dispose();
        this.bullets.splice(i, 1);
        continue;
      }
      _tmp.lerpVectors(b.start, b.end, p);
      // Subtle ballistic arc (parabolic dip peaking mid-flight)
      _tmp.y -= b.drop * 4 * p * (1 - p);
      b.grp.position.copy(_tmp);
      const fade = p > 0.78 ? Math.max(0, (1 - p) / 0.22) : 1;
      b.coreMat.opacity = fade * 0.98;
      if (b.glowMat) b.glowMat.opacity = fade * 0.65;
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].t -= dt;
      this.tracers[i].line.material.opacity = Math.max(0, this.tracers[i].t * 11);
      if (this.tracers[i].t <= 0) {
        this.game.scene.remove(this.tracers[i].line);
        this.tracers[i].line.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }
    const col = this.game.world?.collision;
    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.t -= dt;
      c.vel.y -= 18 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += dt * c.spin.x;
      c.mesh.rotation.y += dt * c.spin.y;
      c.mesh.rotation.z += dt * c.spin.z;
      const fy = col ? col.floorY(c.mesh.position.x, c.mesh.position.z, c.mesh.position.y + 0.3) : 0;
      if (c.mesh.position.y <= fy + 0.015 && c.vel.y < 0) {
        c.mesh.position.y = fy + 0.015;
        c.vel.y = -c.vel.y * 0.36;
        c.vel.x *= 0.62; c.vel.z *= 0.62;
        c.spin.multiplyScalar(0.55);
        c.bounces = (c.bounces || 0) + 1;
      }
      if (c.t <= 0) {
        this.game.scene.remove(c.mesh);
        this.casings.splice(i, 1);
      }
    }
  }
}
