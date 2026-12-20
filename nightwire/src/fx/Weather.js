import * as THREE from 'three';
import { lightningEnvelope, nextLightningGap } from './cine.mjs';

// Rain is drawn as short streaks (line segments) instead of dots: two vertices per drop,
// tail offset by fall speed and wind, additive so neon and sodium light pick it up.
const WIND = 0.26;

function seedRain(n, streak) {
  const pos = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const x = Math.random() * 24 - 12;
    const y = Math.random() * 16;
    const z = Math.random() * 18 - 4;
    pos.set([x, y, z, x - WIND * streak, y + streak, z - WIND * 0.6 * streak], i * 6);
  }
  return pos;
}

export class Weather {
  constructor(game) {
    this.game = game;
    const n = game.qualityProfile?.rain || (game.settings.reducedFx ? 280 : 900);
    this.n = n;
    this.streak = game.qualityProfile?.rainStreak ?? 0.32;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(seedRain(n, this.streak), 3));
    this.pts = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      color: 0x9fb8cc, transparent: true, opacity: 0.32,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    }));
    this.pts.frustumCulled = false;
    game.camera.add(this.pts);
    this.geo = geo;

    const sn = game.qualityProfile?.steam || (game.settings.reducedFx ? 40 : 120);
    this.sn = sn;
    const sp = new Float32Array(sn * 3);
    for (let i = 0; i < sn; i++) {
      sp[i * 3] = (Math.random() - 0.5) * 4;
      sp[i * 3 + 1] = Math.random() * 2.4;
      sp[i * 3 + 2] = (Math.random() - 0.5) * 4;
    }
    this.steamGeo = new THREE.BufferGeometry();
    this.steamGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.steam = new THREE.Points(this.steamGeo, new THREE.PointsMaterial({
      color: 0xb8c4d0, size: 0.22, transparent: true, opacity: 0.18, depthWrite: false,
    }));
    this.steam.position.set(2, 0.4, -48);
    game.scene.add(this.steam);
    this.steam2 = this.steam.clone();
    this.steam2.position.set(-8, 0.2, -104);
    game.scene.add(this.steam2);
    // Lightning (cine.mjs): rarer and weaker on lower tiers via profile.storm.
    this._elapsed = 0;
    this._strikeAt = -Infinity;
    this._lightningT = nextLightningGap(Math.random(), game.qualityProfile?.storm ?? 0);

    // Subtle wet-street raindrop splashes near the player (pooled Points, scaled by tier).
    this.splashN = Math.min(72, Math.max(0, Math.round((n || 0) / 14)));
    this._splashPos = new Float32Array(Math.max(1, this.splashN) * 3);
    this._splashAge = new Float32Array(Math.max(1, this.splashN));
    for (let i = 0; i < this.splashN; i++) this._splashAge[i] = Math.random();
    this.splashGeo = new THREE.BufferGeometry();
    this.splashGeo.setAttribute('position', new THREE.BufferAttribute(this._splashPos, 3).setUsage(THREE.DynamicDrawUsage));
    const sc = document.createElement('canvas');
    sc.width = sc.height = 32;
    const sctx = sc.getContext('2d');
    const sg = sctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    sg.addColorStop(0, 'rgba(200,225,245,0.85)');
    sg.addColorStop(0.45, 'rgba(150,195,225,0.32)');
    sg.addColorStop(1, 'rgba(120,170,210,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 32, 32);
    const splashTex = new THREE.CanvasTexture(sc);
    this.splashes = new THREE.Points(this.splashGeo, new THREE.PointsMaterial({
      color: 0x9ec0d8, map: splashTex, size: 0.085, transparent: true, opacity: 0.32,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    }));
    this.splashes.frustumCulled = false;
    this.splashes.visible = this.splashN > 0 && !game.settings.reducedFx;
    game.scene.add(this.splashes);
  }

  setDensity(rain, steam) {
    const streak = this.game.qualityProfile?.rainStreak ?? this.streak;
    if (rain !== this.n || streak !== this.streak) {
      this.n = rain;
      this.streak = streak;
      this.geo.setAttribute('position', new THREE.BufferAttribute(seedRain(rain, streak), 3));
    }
    if (steam !== this.sn) {
      this.sn = steam;
      const sp = new Float32Array(steam * 3);
      for (let i = 0; i < steam; i++) {
        sp[i * 3] = (Math.random() - 0.5) * 4;
        sp[i * 3 + 1] = Math.random() * 2.4;
        sp[i * 3 + 2] = (Math.random() - 0.5) * 4;
      }
      this.steamGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    }
  }

  update(dt) {
    const profile = this.game.qualityProfile;
    if (this.game.settings.reducedFx) {
      this.pts.visible = false;
      this.steam.visible = this.steam2.visible = false;
      if (this.splashes) this.splashes.visible = false;
      if (this.game.hemi) this.game.hemi.intensity = profile?.hemi ?? 0.7;
      return;
    }
    this.pts.visible = true;
    // Double-strike lightning flash on the hemisphere light + rain streaks.
    // Motion off silences it; the base intensity is always restored.
    this._elapsed += dt;
    const storm = this.game.settings.motion ? (profile?.storm ?? 0) : 0;
    this._lightningT -= dt;
    if (storm > 0 && this._lightningT <= 0) {
      this._strikeAt = this._elapsed;
      this._lightningT = nextLightningGap(Math.random(), storm);
      this.game.audio?.thunder?.();
    }
    const flash = lightningEnvelope(this._elapsed - this._strikeAt) * storm;
    if (this.game.hemi) this.game.hemi.intensity = (profile?.hemi ?? 0.7) + flash * 1.15;
    this.pts.material.opacity = 0.32 + flash * 0.35;
    this.steam.visible = this.steam2.visible = true;
    const a = this.geo.attributes.position.array;
    const L = this.streak;
    for (let i = 0; i < this.n; i++) {
      const k = i * 6;
      const fall = dt * (9 + (i % 5));
      const drift = dt * 2.4;
      a[k + 1] -= fall; a[k + 4] -= fall;
      a[k + 2] += drift; a[k + 5] += drift;
      if (a[k + 1] < -2) {
        const x = Math.random() * 24 - 12;
        const z = Math.random() * 18 - 8;
        a[k] = x; a[k + 1] = 14; a[k + 2] = z;
        a[k + 3] = x - WIND * L; a[k + 4] = 14 + L; a[k + 5] = z - WIND * 0.6 * L;
      }
    }
    this.geo.attributes.position.needsUpdate = true;

    const s = this.steamGeo.attributes.position.array;
    for (let i = 0; i < this.sn; i++) {
      s[i * 3 + 1] += dt * (0.35 + (i % 3) * 0.12);
      s[i * 3] += Math.sin(this.game.time.elapsed + i) * dt * 0.15;
      if (s[i * 3 + 1] > 3.2) {
        s[i * 3] = (Math.random() - 0.5) * 4;
        s[i * 3 + 1] = 0;
        s[i * 3 + 2] = (Math.random() - 0.5) * 4;
      }
    }
    this.steamGeo.attributes.position.needsUpdate = true;

    if (this.splashes && this.splashN > 0) {
      const showSplash = !this.game.settings.reducedFx && this.n > 0;
      this.splashes.visible = showSplash;
      if (showSplash && this.game.player) {
        const px = this.game.player.pos.x;
        const py = this.game.player.pos.y + 0.03;
        const pz = this.game.player.pos.z;
        const sp = this._splashPos;
        const sa = this._splashAge;
        for (let i = 0; i < this.splashN; i++) {
          sa[i] += dt * (2.6 + (i % 4) * 0.55);
          if (sa[i] >= 1) {
            sa[i] -= 1;
            const ang = Math.random() * Math.PI * 2;
            const rad = 1.6 + Math.random() * 11;
            sp[i * 3] = px + Math.cos(ang) * rad;
            sp[i * 3 + 1] = py;
            sp[i * 3 + 2] = pz + Math.sin(ang) * rad;
          } else {
            sp[i * 3 + 1] = py + Math.sin(sa[i] * Math.PI) * 0.14;
          }
        }
        this.splashGeo.attributes.position.needsUpdate = true;
      }
    }
  }
}
