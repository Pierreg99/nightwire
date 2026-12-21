import * as THREE from 'three';
import { modeById, waveSpec, scoreKill, waveBonus, CONTRACT, contractMedal, gradeRun, rewards, formatTime, accuracy, ARCHETYPES } from './rules.mjs';
import { saveProfile, recordRun, levelFor } from './progression.mjs';
import { WEAPONS } from '../weapons/defs.js';
import { contractsForMode, evaluateContracts, contractLine } from './contracts.mjs';
import { createCombo, comboKill, comboExpire, comboReset, comboLine } from './combo.mjs';
import { unlockPointer } from '../core/Input.js';

// Open ground in the Hafen (checked against collision at runtime, nudged if blocked).
const SURVIVAL_POINTS = [
  [22, -40], [28, -52], [14, -64], [0, -62], [-8, -40], [30, -30], [-12, -28], [24, -78],
  [2, -78], [36, -60], [-6, -70], [16, -20], [-2, -24], [34, -42], [8, -86], [-14, -80],
];
const CONTRACT_POINTS = [
  [14, -36], [0, -44], [20, -50], [8, -60], [-6, -32], [28, -66], [-2, -78],
  [5, 12], [-8, 26], [8, 38], [-6, 56], [6, 72],
];
const PICKUP_COLORS = { ammo: 0xffb35a, med: 0x3ee0ff, cache: 0xff2d6a, frag: 0xff6aa0 };

const freshStats = () => ({ kills: 0, headshots: 0, shots: 0, hits: 0, score: 0, wave: 0, reached: 0, time: 0, cleared: false, penalty: 0, downs: 0, targets: 0, found: [], fragKills: 0, meleeKills: 0, bestStreak: 0, streakBonus: 0 });

export class ModeDirector {
  constructor(game) {
    this.game = game;
    this.id = null;
    this.active = false;
    this.objective = null;
    this.line = '';
    this.stats = freshStats();
    this.combo = createCombo();
    this.contracts = [];
    this._contractLatched = new Set();
    this.damageScale = 1;
    this.pickups = [];
    this.beacons = [];
    this.queue = [];
    this._v = new THREE.Vector3();
    game.bus.on('death', () => this.onDeath());
  }

  get profile() { return this.game.profile; }

  start(id) {
    const g = this.game;
    this.id = modeById(id).id;
    this.profile.lastMode = this.id;
    saveProfile(globalThis.localStorage, this.profile);
    this.stats = freshStats();
    // Two side contracts ride along with every mode, rotated by run count.
    this.contracts = contractsForMode(this.id, this.profile.runs || 0);
    this._contractsDone = 0;
    this._contractLatched = new Set();
    this.combo = createCombo();
    this.active = true;
    this.damageScale = 1;
    document.body.dataset.mode = this.id;
    if (this.id === 'story') {
      this.objective = null;
      g.presenter.intro();
      g.story.boot();
      g.hud.notify('SIDE CONTRACTS · ' + this.contracts.map((c) => c.name).join(' + '));
      return;
    }
    const SUBS = { survival: 'HAFEN · GRID DOWN · WAVES', contract: '12 TARGETS · HAFEN + NEON-STRIP · CLOCK RUNNING', free: 'NEO-DUISBURG · NO CONTRACT · HEAT LIVE' };
    g.presenter.modeIntro(modeById(this.id).tag, modeById(this.id).name, SUBS[this.id] || '');
    if (this.id === 'survival') this._startSurvival();
    else if (this.id === 'contract') this._startContract();
    else this._startFree();
    g.hud.notify('SIDE CONTRACTS · ' + this.contracts.map((c) => c.name + ' (' + c.blurb + ')').join(' · '));
  }

  // ---------- BLACKOUT (survival) ----------
  _startSurvival() {
    const g = this.game;
    // Clear the Hafen of slice NPCs: the arena belongs to the waves.
    g.npcs.removeWhere((n) => n.mesh.position.z < -14 && !n.tag);
    g.heat.frozen = true;
    // Waves put 4-9 shooters on the player at once: softer hits and a slower trigger than the story crews.
    this.damageScale = 0.5;
    this.state = 'intermission';
    this.timer = 5;
    this.wave = 0;
    this.objective = 'BLACKOUT · hold the Hafen. First wave inbound.';
    g.hud.subtitle('KITE', 'Grid’s down on the docks. Crews smell an easy score. Make it expensive.');
  }

  _startWave(n) {
    const g = this.game;
    this.spec = waveSpec(n);
    this.wave = n;
    this.stats.reached = n;
    this.queue = this.spec.enemies.slice();
    this.spawnT = 0.4;
    this.state = 'wave';
    g.hud.notify(this.spec.boss ? 'WAVE ' + n + ' · WARDEN KRAUSE INBOUND' : 'WAVE ' + n);
    if (this.spec.boss) this.spawnBoss();
    g.audio?.heat(2);
    if (this.spec.boss) g.hud.subtitle('KITE', 'Heavy armour on the quay. Frags, then aim for the visor.');
  }

  _freeSpot(x, z) {
    const col = this.game.world.collision;
    for (let ring = 0; ring < 6; ring++) {
      const steps = ring === 0 ? 1 : 8;
      for (let s = 0; s < steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        const p = new THREE.Vector3(x + Math.cos(a) * ring * 1.5, 0, z + Math.sin(a) * ring * 1.5);
        p.y = col.floorY(p.x, p.z, 2);
        if (p.y > 1.2) continue;
        const q = p.clone();
        col.resolve(q, 0.3, 1.6, 0.35);
        if (q.distanceTo(p) < 0.05) return p;
      }
    }
    return null;
  }

  _spawnPoint() {
    const pp = this.game.player.pos;
    const ok = [];
    for (const [x, z] of SURVIVAL_POINTS) {
      const d = Math.hypot(x - pp.x, z - pp.z);
      if (d > 16 && d < 55) ok.push([x, z]);
    }
    const list = ok.length ? ok : SURVIVAL_POINTS;
    for (let tries = 0; tries < 4; tries++) {
      const [x, z] = list[Math.floor(Math.random() * list.length)];
      const p = this._freeSpot(x, z);
      if (p) return p;
    }
    return new THREE.Vector3(list[0][0], 0, list[0][1]);
  }

  _updateSurvival(dt) {
    const g = this.game;
    if (this.state === 'intermission') {
      this.timer -= dt;
      this.objective = 'BLACKOUT · wave ' + (this.wave + 1) + ' in ' + Math.max(0, Math.ceil(this.timer)) + ' s';
      if (this.timer <= 0) this._startWave(this.wave + 1);
    } else if (this.state === 'wave') {
      const alive = g.npcs.aliveTagged('wave');
      this.spawnT -= dt;
      if (this.queue.length && alive < this.spec.maxAlive && this.spawnT <= 0) {
        const e = this.queue.shift();
        const p = this._spawnPoint();
        g.npcs.spawn({
          type: e.type, key: e.key, x: p.x, z: p.z, yaw: 0, hostile: true, hunt: true,
          hp: e.hp, speed: e.speed, dmg: e.dmg, tag: 'wave', noHeat: true, fireDelay: 1.8,
        });
        this.spawnT = 0.75;
      }
      const left = alive + this.queue.length;
      this.objective = 'BLACKOUT · wave ' + this.wave + ' · ' + left + ' hostile' + (left === 1 ? '' : 's') + ' left';
      if (!this.queue.length && alive === 0) {
        const bonus = waveBonus(this.wave);
        this.stats.score += bonus;
        this.stats.wave = this.wave;
        g.health.heal(g.health.max);
        g.weapons.resupply(0.5);
        g.hud.notify('WAVE ' + this.wave + ' CLEAR · +' + bonus + ' · RESUPPLIED');
        g.audio?.objective();
        this.state = 'intermission';
        this.timer = this.spec.intermission;
      }
    }
    this.line = 'WAVE ' + Math.max(1, this.wave) + ' · SCORE ' + this.stats.score.toLocaleString('en-US');
  }

  /** Spawn the 3-phase Harbor Boss (WARDEN KRAUSE // DOCK ENFORCER). */
  spawnBoss(x, z) {
    const g = this.game;
    const spot = (typeof x === 'number' && typeof z === 'number')
      ? new THREE.Vector3(x, 0, z)
      : this._spawnPoint();
    const boss = g.npcs.spawnBoss(spot.x, spot.z, { tag: this.id === 'survival' ? 'wave' : 'boss' });
    g.hud.notify('BOSS ENCOUNTER · WARDEN KRAUSE // DOCK ENFORCER');
    g.hud.subtitle('KITE', 'Warden Krause on the dock. Aim for his visor or chest reactor — slide out of shock rings!');
    g.audio?.heat(3);
    return boss;
  }

  // ---------- WIRE RUN (time trial) ----------
  _startContract() {
    const g = this.game;
    g.npcs.removeWhere((n) => n.type === 'dummy' && !n.tag);
    this.stats.targets = CONTRACT.targets;
    const beamGeo = new THREE.CylinderGeometry(0.06, 0.06, 14, 6, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xff2d6a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    CONTRACT_POINTS.slice(0, CONTRACT.targets).forEach(([x, z], i) => {
      const p = this._freeSpot(x, z) || new THREE.Vector3(x, 0, z);
      const n = g.npcs.spawn({ type: 'dummy', dummy: true, x: p.x, z: p.z, yaw: i * 0.7, hostile: false, tag: 'contract', noHeat: true, hp: 40 });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(p.x, p.y + 7, p.z);
      g.scene.add(beam);
      n.beacon = beam;
      this.beacons.push(beam);
    });
    this.objective = 'WIRE RUN · ' + CONTRACT.targets + ' targets · follow the magenta beams';
    g.hud.subtitle('KITE', 'Twelve marked dummies. Clock’s running. Don’t clip a civilian, it costs you.');
  }

  _updateContract(dt) {
    const g = this.game;
    this.stats.time += dt;
    const pp = g.player.pos;
    let left = 0;
    let near = Infinity;
    for (const n of g.npcs.list) {
      if (n.tag !== 'contract' || !n.alive) continue;
      left++;
      near = Math.min(near, n.mesh.position.distanceTo(pp));
    }
    const t = this.stats.time + this.stats.penalty;
    this.objective = 'WIRE RUN · ' + left + ' left' + (Number.isFinite(near) ? ' · nearest ' + Math.round(near) + ' m' : '');
    this.line = formatTime(t) + ' · PAR ' + formatTime(CONTRACT.gold) + (this.stats.penalty ? ' · +' + this.stats.penalty + ' s' : '');
    if (left === 0) {
      this.stats.cleared = true;
      this.finish('cleared');
    }
  }

  // ---------- NIGHT SHIFT (free roam) ----------
  _startFree() {
    this.objective = 'NIGHT SHIFT · free roam. Pause → END SESSION banks your XP.';
    this.game.hud.subtitle('KITE', 'No job tonight. District’s yours. Heat still remembers faces.');
  }

  // ---------- shared ----------
  update(dt) {
    if (!this.active) return;
    if (this.id !== 'contract') this.stats.time += dt;
    if (this.id === 'survival') this._updateSurvival(dt);
    else if (this.id === 'contract') this._updateContract(dt);
    else if (this.id === 'free') this.line = 'KILLS ' + this.stats.kills + ' · ' + formatTime(this.stats.time);
    else this.line = '';
    comboExpire(this.combo, this.stats.time);
    const streak = comboLine(this.combo, this.stats.time);
    if (streak) this.line = this.line ? this.line + ' · ' + streak : streak;
    const side = contractLine(this.contracts, this.stats, this._contractLatched);
    if (side) this.line = this.line ? this.line + ' · ' + side : side;
    this._checkContracts();
    this._updatePickups(dt);
  }

  _checkContracts() {
    const { done } = evaluateContracts(this.contracts, this.stats, this._contractLatched);
    for (const c of done) this._contractLatched.add(c.id);
    if (done.length > (this._contractsDone || 0)) {
      const fresh = done[done.length - 1];
      this._contractsDone = done.length;
      this.game.hud.notify('SIDE CONTRACT ✓ ' + fresh.name + ' · +' + fresh.reward.xp + ' XP · +' + fresh.reward.credits + ' CR');
      this.game.audio?.objective();
    }
  }

  onShot(hit, head) {
    if (!this.active) return;
    this.stats.shots += 1;
    if (hit) this.stats.hits += 1;
  }

  onFrag() {}

  onHurt(n) {
    if (!this.active) return;
    if (this.id === 'contract' && n.type === 'civil' && !n.penalized) {
      n.penalized = true;
      this.stats.penalty += CONTRACT.civilianPenalty;
      this.game.hud.notify('CIVILIAN HIT · +' + CONTRACT.civilianPenalty + ' s');
    }
  }

  onKill(n, head, cause = 'gun') {
    if (!this.active) return;
    const g = this.game;
    if (n.type === 'civil') return;
    if (this.id === 'contract' && n.tag !== 'contract') return;
    if (n.type === 'dummy' && this.id !== 'contract') return;
    this.stats.kills += 1;
    if (head) this.stats.headshots += 1;
    if (cause === 'frag') this.stats.fragKills += 1;
    if (cause === 'melee') this.stats.meleeKills += 1;
    if (n.beacon) { g.scene.remove(n.beacon); n.beacon = null; }
    const key = ARCHETYPES[n.key] ? n.key : (ARCHETYPES[n.type] ? n.type : 'crew');
    const base = this.id === 'contract' ? 150 + (head ? 50 : 0) : scoreKill(key, head);
    // Kill-streak combo: chained kills multiply the score (combo.mjs).
    const combo = comboKill(this.combo, this.stats.time, base);
    this.stats.bestStreak = this.combo.best;
    this.stats.streakBonus += combo.bonus;
    this.stats.score += base + combo.bonus;
    if (combo.milestone) {
      g.hud.notify(combo.milestone + ' ×' + combo.streak + ' · ' + combo.multiplier + '× SCORE');
      g.audio?.streak?.(combo.streak);
    }
    if (this.id === 'contract') {
      g.audio?.objective();
      return;
    }
    if (this.id === 'survival' && n.tag === 'wave') this._rollDrop(n, key);
  }

  _rollDrop(n, key) {
    const p = n.mesh.position;
    if (key === 'heavy') { this.dropPickup('cache', p); return; }
    const r = Math.random();
    if (r < 0.16) this.dropPickup('ammo', p);
    else if (r < 0.25) this.dropPickup('med', p);
    else if (r < 0.3) this.dropPickup('frag', p);
  }

  dropPickup(kind, at) {
    const g = this.game;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.24, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x15171a, emissive: PICKUP_COLORS[kind], emissiveIntensity: 1.6, roughness: 0.5 }),
    );
    mesh.position.set(at.x, g.world.collision.floorY(at.x, at.z, at.y + 1) + 0.35, at.z);
    g.scene.add(mesh);
    this.pickups.push({ kind, mesh, t: 30, baseY: mesh.position.y });
  }

  _updatePickups(dt) {
    const g = this.game;
    const pp = g.player.pos;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const k = this.pickups[i];
      k.t -= dt;
      k.mesh.rotation.y += dt * 2;
      k.mesh.position.y = k.baseY + Math.sin(k.t * 3) * 0.06;
      const d = Math.hypot(k.mesh.position.x - pp.x, k.mesh.position.z - pp.z);
      if (d < 1.4 || k.t <= 0) {
        if (d < 1.4) this._collect(k.kind);
        g.scene.remove(k.mesh);
        k.mesh.geometry.dispose();
        k.mesh.material.dispose();
        this.pickups.splice(i, 1);
      }
    }
  }

  _collect(kind) {
    const g = this.game;
    g.audio?.ui();
    if (kind === 'ammo') { g.weapons.resupply(0.35); g.hud.notify('AMMO · RESERVES TOPPED UP'); }
    else if (kind === 'med') { g.health.heal(45); g.hud.notify('MED KIT · +45'); }
    else if (kind === 'frag') { g.weapons.addFrags(1); g.hud.notify('KNOT FRAG +1'); }
    else if (kind === 'cache') {
      const locked = WEAPONS.filter((w) => !g.weapons.owned.has(w.id));
      if (locked.length) {
        const w = locked[Math.floor(Math.random() * locked.length)];
        g.weapons.grant(w.id);
        this.stats.found.push(w.id);
        g.hud.notify('WEAPON CACHE · ' + w.name + ' (THIS RUN) · KEY ' + (WEAPONS.indexOf(w) + 1));
      } else {
        g.weapons.addFrags(2);
        g.weapons.resupply(0.5);
        g.hud.notify('WEAPON CACHE · +2 FRAGS · AMMO');
      }
    }
  }

  onDeath() {
    if (!this.active) return;
    comboReset(this.combo);
    if (this.id === 'survival') {
      setTimeout(() => this.finish('down'), 700);
    } else if (this.id === 'contract') {
      // Health re-emits 'death' for every hit while at 0 HP: count one down per 3 s.
      const now = performance.now();
      if (now - (this._downAt || -1e9) < 3000) return;
      this._downAt = now;
      this.stats.downs += 1;
      this.stats.penalty += CONTRACT.downPenalty;
      this.game.hud.notify('DOWNED · +' + CONTRACT.downPenalty + ' s');
    }
  }

  /** Story extract: book the clear, then show the stats on the existing end card. */
  onStoryExtract(kind) {
    if (!this.active || this.id !== 'story') return;
    this.stats.cleared = true;
    const res = this._book();
    const el = document.getElementById('end-stats');
    if (el) el.textContent = 'GRADE ' + res.grade + ' · ' + this.stats.kills + ' KILLS · SIDE ' + res.stats.contractsDone.length + '/' + res.stats.contractsTotal + ((res.stats.bestStreak || 0) >= 3 ? ' · BEST STREAK ×' + res.stats.bestStreak : '') + ' · +' + res.reward.xp + ' XP · +' + res.reward.credits + ' CR' + (res.rec.leveledUp ? ' · LEVEL ' + res.rec.level + '!' : '');
    this.active = false;
    void kind;
  }

  _book() {
    const stats = { ...this.stats };
    stats.bestStreak = Math.max(stats.bestStreak || 0, this.combo?.best || 0);
    const side = evaluateContracts(this.contracts, stats, this._contractLatched);
    stats.contractBonus = side.bonus;
    stats.contractsDone = side.done.map((c) => c.name);
    stats.contractsTotal = side.total;
    if (this.id === 'contract') stats.time = this.stats.time + this.stats.penalty;
    const reward = rewards(this.id, stats);
    const rec = recordRun(this.profile, this.id, stats, reward);
    saveProfile(globalThis.localStorage, this.profile);
    return { stats, reward, rec, grade: gradeRun(this.id, stats) };
  }

  /** Ends the run and shows the results card. outcome: down | cleared | quit */
  finish(outcome) {
    const g = this.game;
    if (!this.active) return;
    this.active = false;
    const res = this._book();
    const s = res.stats;
    for (const b of this.beacons) g.scene.remove(b);
    g.mode = 'results';
    g.input.blocked = true;
    g.touch?.releaseAll();
    document.body.classList.remove('in-game');
    unlockPointer();
    document.getElementById('hud')?.classList.add('hidden');
    document.getElementById('touch')?.classList.add('hidden');
    const m = modeById(this.id);
    const headline = this.id === 'survival'
      ? (outcome === 'down' ? 'FLATLINED ON WAVE ' + Math.max(1, s.reached) : 'SHIFT ENDED · WAVE ' + Math.max(1, s.reached))
      : this.id === 'contract' ? (s.cleared ? 'CONTRACT CLEARED' : 'CONTRACT ABANDONED')
      : this.id === 'story' ? 'SESSION ENDED' : 'CLOCKED OUT';
    const medal = this.id === 'contract' && s.cleared ? contractMedal(s.time) : null;
    const rows = [];
    if (this.id === 'survival') rows.push(['WAVES CLEARED', s.wave], ['SCORE', s.score.toLocaleString('en-US')]);
    if (this.id === 'contract') rows.push(['TIME', formatTime(s.time)], ['TARGETS', s.kills + ' / ' + CONTRACT.targets], ['PENALTIES', '+' + s.penalty + ' s'], ['MEDAL', medal || '—']);
    rows.push(['KILLS', s.kills], ['HEADSHOTS', s.headshots], ['ACCURACY', Math.round(accuracy(s) * 100) + ' %'], ['TIME ON SHIFT', formatTime(this.id === 'contract' ? this.stats.time : s.time)]);
    if ((s.bestStreak || 0) >= 2) rows.push(['BEST STREAK', '×' + s.bestStreak + ((s.streakBonus || 0) > 0 ? ' · +' + s.streakBonus + ' SCORE' : '')]);
    if (s.found.length) rows.push(['CACHES FOUND', s.found.map((id) => WEAPONS.find((w) => w.id === id)?.name).join(', ')]);
    if (s.contractsTotal) rows.push(['SIDE CONTRACTS', s.contractsDone.length + ' / ' + s.contractsTotal + (s.contractsDone.length ? ' · ' + s.contractsDone.join(', ') : '')]);
    const lv = levelFor(this.profile.xp);
    const card = document.getElementById('results');
    card.querySelector('.res-kicker').textContent = m.tag + ' · ' + m.name;
    card.querySelector('.res-head').textContent = headline;
    card.querySelector('.res-grade').textContent = medal && medal !== 'NONE' ? medal : res.grade;
    card.querySelector('.res-grade').dataset.medal = medal || '';
    const grid = card.querySelector('.res-grid');
    grid.textContent = '';
    for (const [k, v] of rows) {
      const a = document.createElement('span'); a.textContent = k;
      const b = document.createElement('b'); b.textContent = String(v);
      grid.append(a, b);
    }
    card.querySelector('.res-reward').textContent = '+' + res.reward.xp + ' XP · +' + res.reward.credits + ' CR' + (res.rec.newBest ? ' · NEW BEST' : '') + (res.rec.leveledUp ? ' · LEVEL UP' : '');
    card.querySelector('.res-level').textContent = 'LEVEL ' + lv.level + ' · ' + lv.into + ' / ' + lv.need + ' XP · ' + this.profile.credits.toLocaleString('en-US') + ' CR';
    card.querySelector('.res-bar i').style.width = Math.round((lv.into / lv.need) * 100) + '%';
    card.classList.remove('hidden');
    document.getElementById('btn-res-again').onclick = () => {
      try { sessionStorage.setItem('nightwire.autodeploy', this.id); } catch { /* private mode */ }
      location.reload();
    };
    document.getElementById('btn-res-menu').onclick = () => location.reload();
    return res;
  }

  /** Pause menu → END SESSION. */
  endSession() {
    if (!this.active) { location.reload(); return; }
    this.finish('quit');
  }

  /** Results → PLAY AGAIN reloads with this flag, the menu deploys straight into the same mode. */
  static takeAutodeploy() {
    try {
      const id = sessionStorage.getItem('nightwire.autodeploy');
      sessionStorage.removeItem('nightwire.autodeploy');
      return id;
    } catch { return null; }
  }
}

