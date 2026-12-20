import * as THREE from 'three';
import { clamp } from '../core/math.js';
import { Stance } from './Stance.js';
import { adsMoveScale } from '../weapons/handling.mjs';

export class FPSController {
  constructor(game) {
    this.game = game;
    this.pos = new THREE.Vector3(6.2, 0, -26.5);
    this.vel = new THREE.Vector3();
    this.yaw = -0.33;
    this.pitch = 0;
    this.onGround = false;
    this.crouch = false;
    this.sprint = false;
    this.stance = new Stance();
    this.height = 1.72;
    this.eye = 1.62;
    this.radius = 0.32;
    this.bob = 0;
    this.fovPunch = 0;
    // Camera feel (all gated by settings.motion): trauma shake, landing spring, sprint FOV, strafe roll, tactical slide.
    this.trauma = 0;
    this.landY = 0;
    this.landV = 0;
    this.roll = 0;
    this.sprintFov = 0;
    this.slideT = 0;
    this.slideCd = 0;
    this.slideDir = new THREE.Vector3();
    this._stepPhase = 0;
    this._shakeT = 0;
    this.inVehicle = null;
    this.wish = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.right = new THREE.Vector3();
  }

  spawn(s) {
    this.pos.set(s.x, s.y, s.z);
    this.yaw = s.yaw ?? 0;
    this.vel.set(0, 0, 0);
    this.slideT = 0;
    this.slideCd = 0;
    this.crouch = false;
  }

  addTrauma(v) {
    this.trauma = Math.min(1, this.trauma + v);
  }

  get eyePos() {
    return new THREE.Vector3(this.pos.x, this.pos.y + this.eye, this.pos.z);
  }

  get slideBlend() {
    return this.stance.slideBlend;
  }

  update(dt) {
    const g = this.game;
    if (this.inVehicle) return;
    const look = g.input.consumeLook();
    this.lookDelta = look;
    this.yaw -= look.x;
    this.pitch = clamp(this.pitch - look.y, -1.45, 1.45);

    this.slideCd = Math.max(0, this.slideCd - dt);
    const crouchPressed = g.input.pressed('ControlLeft') || g.input.pressed('KeyC');
    const curSpd = Math.hypot(this.vel.x, this.vel.z);
    if (crouchPressed) {
      // Sprinting + crouch on ground triggers a tactical slide.
      if (!this.crouch && this.sprint && this.onGround && curSpd > 4.1 && this.slideCd <= 0) {
        this.slideT = 0.62;
        this.slideCd = 0.95;
        this.crouch = true;
        this.slideDir.set(this.vel.x, 0, this.vel.z).normalize();
        const boost = Math.min(8.6, curSpd + 2.2);
        this.vel.x = this.slideDir.x * boost;
        this.vel.z = this.slideDir.z * boost;
        this.landV += 0.25;
        this.addTrauma(0.08);
        g.audio?.foot(this.pos, 1.35);
      } else {
        this.crouch = !this.crouch;
        if (!this.crouch) this.slideT = 0;
      }
    }
    if (this.slideT > 0) {
      this.slideT = Math.max(0, this.slideT - dt);
      if (!this.onGround || curSpd < 2.2) this.slideT = 0;
    }

    this.stance.set(this.crouch);
    this.stance.update(dt, this.slideT > 0);
    const axis = g.input.blocked ? { x: 0, z: 0, mag: 0 } : g.input.axis();
    const wantSprint = !this.crouch && this.slideT <= 0 && (g.input.keys.has('ShiftLeft') || g.input.padSprint || axis.mag >= g.settings.autoSprint);
    this.sprint = wantSprint && g.stamina.update(dt, wantSprint && axis.mag > 0.4);
    this.height = this.stance.height;
    this.eye = this.stance.eye;

    this.forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.wish.set(0, 0, 0);
    this.wish.addScaledVector(this.right, axis.x);
    this.wish.addScaledVector(this.forward, -axis.z);
    if (this.wish.lengthSq() > 1) this.wish.normalize();

    if (this.slideT > 0) {
      // Tactical slide: momentum coasts along slideDir with slight steering and smooth friction.
      this.vel.x += this.wish.x * 3.2 * dt;
      this.vel.z += this.wish.z * 3.2 * dt;
      const slideDamp = Math.pow(0.16, dt);
      this.vel.x *= slideDamp;
      this.vel.z *= slideDamp;
    } else {
      // Sights up, feet slow down: ADS movement scale is per weapon class.
      const speed = (this.crouch ? 2.15 : this.sprint ? 6.15 : 4.35)
        * (g.weapons?.def?.moveScale || 1)
        * adsMoveScale(g.weapons?.adsBlend || 0, g.weapons?.def);
      const accel = this.onGround ? 14 : 3.2;
      const wishVel = this.wish.clone().multiplyScalar(speed);
      const hv = new THREE.Vector3(this.vel.x, 0, this.vel.z);
      const dv = wishVel.sub(hv);
      const max = accel * dt * speed;
      if (dv.length() > max) dv.setLength(max);
      this.vel.x += dv.x;
      this.vel.z += dv.z;
      if (this.onGround) {
        this.vel.x *= Math.pow(0.0012, dt);
        this.vel.z *= Math.pow(0.0012, dt);
      }
    }

    this.vel.y -= 22 * dt;
    if (this.onGround && !g.input.blocked && (g.input.pressed('Space') || g.touchJump)) {
      this.vel.y = 6.05;
      this.onGround = false;
      this.slideT = 0;
      if (this.crouch) this.crouch = false;
      g.touchJump = false;
      g.audio?.foot(this.pos, 1.2);
    }
    const wasGround = this.onGround;

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    g.world.collision.resolve(this.pos, this.radius, this.height);

    const floor = g.world.collision.floorY(this.pos.x, this.pos.z, this.pos.y, this.radius);
    this.pos.y += this.vel.y * dt;
    const fallV = this.vel.y;
    if (this.pos.y <= floor) {
      this.pos.y = floor;
      if (this.vel.y < 0) this.vel.y = 0;
      this.onGround = true;
    } else this.onGround = false;

    // Landing: knees take the hit (spring dip), a heavier step and a bit of trauma.
    if (!wasGround && this.onGround && fallV < -4) {
      const hard = Math.min(1, (-fallV - 4) / 8);
      this.landV += 0.35 + hard * 0.9;
      this.addTrauma(0.08 + hard * 0.3);
      g.audio?.foot(this.pos, 1.1 + hard * 0.6);
    }
    this.landV += (-170 * this.landY - 19 * this.landV) * dt;
    this.landY += this.landV * dt;

    const spd = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && spd > 1.2 && this.slideT <= 0) {
      this.bob += dt * spd * 1.7;
      // Footsteps land exactly in the trough of the head bob (sin(2·bob) minimum).
      const phase = Math.floor((this.bob - Math.PI * 0.75) / Math.PI);
      if (phase !== this._stepPhase) {
        this._stepPhase = phase;
        g.audio?.foot(this.pos, this.sprint ? 1 : this.crouch ? 0.4 : 0.7);
      }
    }
    this._speed = spd;
    this._strafe = this.vel.x * this.right.x + this.vel.z * this.right.z;
    this.fovPunch = Math.max(0, this.fovPunch - dt * 18);
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    g.world.recordPath(this.pos);
  }

  applyCamera(cam, dt, ads) {
    // ads is the 0..1 blend from WeaponSystem (older callers may pass a boolean).
    const adsK = typeof ads === 'number' ? Math.min(1, Math.max(0, ads)) : (ads ? 1 : 0);
    const eye = this.eyePos;
    const motion = !!this.game.settings.motion;
    const k = 1 - Math.exp(-10 * dt);
    const slideK = this.stance.slideBlend;
    const bobScale = 1 - slideK * 0.9;
    const bobV = motion && this.onGround ? Math.sin(this.bob * 2) * 0.025 * bobScale : 0;
    const bobX = motion && this.onGround ? Math.sin(this.bob) * 0.018 * (1 - adsK * 0.85) * bobScale : 0;
    const land = motion ? this.landY : 0;
    cam.position.set(
      eye.x + this.right.x * bobX,
      eye.y + bobV - land,
      eye.z + this.right.z * bobX,
    );
    // Strafe roll + tactical slide roll + sprint/slide FOV ease in and out.
    const strafeRoll = THREE.MathUtils.clamp(-(this._strafe || 0) * 0.0042, -0.022, 0.022);
    const slideRoll = slideK * 0.085;
    const rollT = motion ? strafeRoll + slideRoll : 0;
    this.roll += (rollT - this.roll) * k;
    const sprinting = this.sprint && (this._speed || 0) > 3.5 && adsK < 0.4;
    const speedFov = motion ? (slideK > 0.05 ? slideK * 8.5 : (sprinting ? 7 : 0)) : 0;
    this.sprintFov += (speedFov - this.sprintFov) * (1 - Math.exp(-5 * dt));

    // Trauma shake: smooth pseudo-noise, amplitude ~ trauma², none without motion.
    let sx = 0; let sy = 0; let sz = 0;
    if (motion && this.trauma > 0.001) {
      this._shakeT += dt * 38;
      const a = this.trauma * this.trauma;
      const t = this._shakeT;
      sx = (Math.sin(t * 1.1) + Math.sin(t * 2.7 + 1.3) * 0.5) * 0.012 * a;
      sy = (Math.sin(t * 0.9 + 4.0) + Math.sin(t * 2.3 + 0.4) * 0.5) * 0.012 * a;
      sz = Math.sin(t * 1.7 + 2.1) * 0.02 * a;
    }
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw + sy;
    cam.rotation.x = this.pitch + sx + land * 0.25;
    cam.rotation.z = this.roll + sz;
    const base = this.game.settings.fov;
    // FOV follows the ADS blend, so the zoom and the gun arrive together;
    // sprint/slide widens it, the shot punch adds a brief kick on top.
    const target = THREE.MathUtils.lerp(base + this.sprintFov, this.game.weapons.def.adsFov, adsK);
    cam.fov = THREE.MathUtils.lerp(cam.fov, target + this.fovPunch, 1 - Math.exp(-14 * dt));
    cam.updateProjectionMatrix();
  }
}
