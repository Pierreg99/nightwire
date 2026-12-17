import * as THREE from 'three';
import { FRAG } from './defs.js';

const UP = new THREE.Vector3(0, 1, 0);

/** KNOT frags: ballistic arc, floor bounce, wall stop, fuse, radial damage with line-of-sight check. */
export class Grenades {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.blasts = [];
    this.geo = new THREE.SphereGeometry(0.07, 10, 8);
    this.mat = new THREE.MeshStandardMaterial({ color: 0x2a3028, metalness: 0.5, roughness: 0.45, emissive: 0xff2d6a, emissiveIntensity: 0.6 });
    this.blastGeo = new THREE.SphereGeometry(1, 20, 14);
  }

  throw(origin, dir) {
    const mesh = new THREE.Mesh(this.geo, this.mat);
    mesh.position.copy(origin);
    this.game.scene.add(mesh);
    const vel = dir.clone().multiplyScalar(FRAG.speed).addScaledVector(UP, 3.2);
    this.list.push({ mesh, vel, t: FRAG.fuse });
    this.game.audio?.melee();
  }

  update(dt) {
    const col = this.game.world.collision;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const g = this.list[i];
      g.t -= dt;
      g.vel.y -= 16 * dt;
      const p = g.mesh.position;
      const step = g.vel.clone().multiplyScalar(dt);
      const len = step.length();
      if (len > 1e-5) {
        const hit = col.raycast(p, step.clone().normalize(), len + 0.08);
        if (hit) {
          // Wall: reflect off the hit normal and lose most of the energy.
          const n = hit.normal || step.clone().normalize().negate();
          g.vel.reflect(n).multiplyScalar(0.35);
        } else p.add(step);
      }
      const floor = col.floorY(p.x, p.z, p.y + 0.4);
      if (p.y < floor + 0.07) {
        p.y = floor + 0.07;
        if (g.vel.y < 0) g.vel.y *= -0.32;
        g.vel.x *= 0.62;
        g.vel.z *= 0.62;
      }
      g.mesh.rotation.x += dt * 9;
      if (g.t <= 0) {
        this.explode(p.clone());
        this.game.scene.remove(g.mesh);
        this.list.splice(i, 1);
      }
    }
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i];
      b.t += dt;
      const k = b.t / 0.42;
      b.mesh.scale.setScalar(0.6 + k * FRAG.radius * 0.55);
      b.mesh.material.opacity = Math.max(0, 0.75 * (1 - k));
      b.light.intensity = Math.max(0, 60 * (1 - k * 1.6));
      if (k >= 1) {
        this.game.scene.remove(b.mesh, b.light);
        b.mesh.material.dispose();
        this.blasts.splice(i, 1);
      }
    }
  }

  explode(at) {
    const g = this.game;
    const mesh = new THREE.Mesh(this.blastGeo, new THREE.MeshBasicMaterial({
      color: 0xffa04a, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    mesh.position.copy(at);
    const light = new THREE.PointLight(0xff8a3a, 60, 18, 2);
    light.position.copy(at).addScaledVector(UP, 0.6);
    g.scene.add(mesh, light);
    this.blasts.push({ mesh, light, t: 0 });
    for (let i = 0; i < 5; i++) {
      const n = new THREE.Vector3(Math.random() - 0.5, 0.6 + Math.random(), Math.random() - 0.5).normalize();
      g.fx.impact(at.clone().addScaledVector(n, 0.2), n, false);
    }
    g.fx.decal(at.clone().setY(at.y - 0.05), UP, false);
    g.audio?.gun('shotgun', at, 1.6);
    g.audio?.impact(false, at);
    g.neon?.react(at, 1.4);
    const eye = new THREE.Vector3();
    const dPlayer = at.distanceTo(g.player.pos);
    g.player.addTrauma?.(Math.max(0, 0.8 - dPlayer * 0.05));
    let hits = 0;
    let kills = 0;
    for (const n of g.npcs.list) {
      if (!n.alive) continue;
      eye.copy(n.mesh.position).addScaledVector(UP, 1.0);
      const d = eye.distanceTo(at);
      if (d > FRAG.radius) continue;
      const dir = eye.clone().sub(at).normalize();
      const block = g.world.collision.raycast(at.clone().addScaledVector(UP, 0.3), dir, Math.max(0.01, d - 0.4));
      if (block) continue;
      const dmg = FRAG.damage * (1 - d / FRAG.radius) + 20;
      hits++;
      g.npcs.hurt(n, dmg, false, 'frag');
      if (!n.alive) kills++;
    }
    if (hits) g.hud.hitmarker(false, kills > 0);
    if (kills > 0) g.hitstop?.(false);
    if (dPlayer < FRAG.radius * 0.7) {
      g.health.damage(FRAG.damage * FRAG.selfScale * (1 - dPlayer / (FRAG.radius * 0.7)), null);
    }
    g.heat?.add(g.world.zoneAt(at.z) === 'docks' ? 0 : 1);
    g.director?.onFrag(hits, kills);
  }
}
