import { fireLabel, WEAPONS } from '../weapons/defs.js';
import { weaponIconSvg } from '../weapons/weaponIcons.mjs';

const ZONES = { docks: 'HAFEN', strip: 'NEON-STRIP', hof: 'PLATTENBAU' };

export class HUD {
  constructor(game) {
    this.game = game;
    this.el = {
      hp: document.getElementById('hp-fill'),
      st: document.getElementById('st-fill'),
      wname: document.getElementById('w-name'),
      wammo: document.getElementById('w-ammo'),
      wmode: document.getElementById('w-mode'),
      obj: document.getElementById('objective'),
      heat: document.getElementById('heat'),
      zone: document.getElementById('zone-tag'),
      sub: document.getElementById('subtitles'),
      feed: document.getElementById('killfeed'),
      hm: document.getElementById('hitmarker'),
      dmgDir: document.getElementById('dmg-dir'),
      hurt: document.getElementById('hurt'),
      ch: document.getElementById('crosshair'),
      notify: document.getElementById('notify'),
      compass: document.getElementById('compass'),
      modeLine: document.getElementById('mode-line'),
      frag: document.getElementById('w-frag'),
      wicon: document.getElementById('w-icon'),
      wstrip: document.getElementById('w-strip'),
      bossHud: document.getElementById('boss-hud'),
      bossName: document.getElementById('boss-name'),
      bossPhase: document.getElementById('boss-phase'),
      bossFill: document.getElementById('boss-fill'),
      bossSub: document.getElementById('boss-sub'),
      aiCallout: document.getElementById('ai-callout'),
    };
    this.subT = 0;
    this.noteT = 0;
    this.sub = null; // { who, text, shown }
    this.zone = 'docks';
    this._c = {}; // last written values: the DOM is only touched on change
    game.bus.on('notify', (m) => this.notify(m));
  }

  hitmarker(head, kill = false) {
    this.el.hm.className = 'show' + (head ? ' head' : '') + (kill ? ' kill' : '');
    clearTimeout(this._hmT);
    this._hmT = setTimeout(() => { this.el.hm.className = ''; }, kill ? 340 : 180);
  }

  /** Directional damage arc: bearing 0 = ahead, 90 = right, 180 = behind. */
  damageFrom(bearing) {
    if (!this.el.dmgDir || bearing == null) return;
    this.el.dmgDir.style.transform = `rotate(${bearing}deg)`;
    this.el.dmgDir.classList.add('show');
    clearTimeout(this._dmgT);
    this._dmgT = setTimeout(() => this.el.dmgDir.classList.remove('show'), 650);
  }

  kill(text) {
    const d = document.createElement('div');
    d.textContent = `WIRE  ×  ${text}`;
    this.el.feed.prepend(d);
    setTimeout(() => d.remove(), 3200);
  }

  subtitle(who, text, dur = 4.5) {
    // Typewriter (~48 chars/s); the line stays for dur after it has finished typing.
    const instant = this.game.settings.reducedFx || !this.game.settings.motion;
    this.sub = { who, text, shown: instant ? text.length : 0 };
    this.subT = dur + (instant ? 0 : text.length / 48);
    this._renderSub();
    this.game.audio?.radioTick?.();
  }

  _renderSub() {
    const s = this.sub;
    this.el.sub.textContent = '';
    if (!s) return;
    const b = document.createElement('b');
    b.textContent = s.who;
    this.el.sub.append(b, `  ${s.text.slice(0, Math.floor(s.shown))}`);
    if (s.shown < s.text.length) {
      const c = document.createElement('span');
      c.className = 'cursor';
      c.textContent = '▌';
      this.el.sub.append(c);
    }
  }

  _set(key, value, write) {
    if (this._c[key] === value) return;
    this._c[key] = value;
    write(value);
  }

  callout(text) {
    if (!this.el.aiCallout) return;
    this.el.aiCallout.textContent = text;
    this.el.aiCallout.classList.remove('hidden');
    this.calloutT = 1.65;
  }

  updateBoss(boss) {
    const el = this.el;
    if (!el.bossHud) return;
    if (!boss || !boss.alive || !boss.bossState) {
      el.bossHud.classList.add('hidden');
      return;
    }
    const bs = boss.bossState;
    el.bossHud.classList.remove('hidden');
    el.bossHud.classList.toggle('weak-hit', (bs.weakFlashT || 0) > 0);
    this._set('bossName', bs.name, (v) => { el.bossName.textContent = v; });
    const phaseTxt = 'PHASE ' + bs.phaseRoman + ' · ' + bs.phaseLabel;
    this._set('bossPhase', phaseTxt, (v) => { el.bossPhase.textContent = v; });
    const pct = Math.max(0, Math.min(100, (bs.hp / Math.max(1, bs.maxHp)) * 100)).toFixed(1);
    this._set('bossHp', pct, (v) => { el.bossFill.style.width = v + '%'; });
    const sub = bs.laserState === 'telegraph' ? '⚠ LASER LOCK-ON — TAKE COVER!' : bs.title + ' · WEAK POINTS: VISOR & REACTOR CORE';
    this._set('bossSub', sub, (v) => { el.bossSub.textContent = v; });
  }

  notify(text) {
    this.el.notify.textContent = text;
    this.noteT = 2.6;
  }

  update(dt) {
    const g = this.game;
    const el = this.el;
    this._set('hp', Math.round(g.health.hp), (v) => { el.hp.style.width = `${v}%`; });
    this._set('st', Math.round(g.stamina.v), (v) => { el.st.style.width = `${v}%`; });
    this._set('wname', g.weapons.def.name, (v) => { el.wname.textContent = v; });
    this._set('wid', g.weapons.def.id, (id) => {
      if (el.wicon) el.wicon.innerHTML = weaponIconSvg(id);
    });
    const ownedKey = g.weapons.def.id + '|' + [...g.weapons.owned].join(',');
    this._set('wstrip', ownedKey, () => {
      if (!el.wstrip) return;
      el.wstrip.innerHTML = WEAPONS.map((w, i) => g.weapons.isOwned(i)
        ? `<span class="ws${w.id === g.weapons.def.id ? ' on' : ''}" title="${w.name}">${weaponIconSvg(w.id)}</span>`
        : '').join('');
    });
    const a = g.weapons.mag;
    this._set('ammo', `${a.mag}/${a.reserve}`, () => { el.wammo.innerHTML = `<b>${a.mag}</b><span> / ${a.reserve}</span>`; });
    const fire = fireLabel(g.weapons.def);
    const stance = g.weapons.ads ? 'ADS' : g.player.crouch ? 'CROUCH' : g.player.sprint ? 'SPRINT' : 'HIP';
    this._set('wmode', `${stance} · ${fire}`, (v) => { el.wmode.textContent = v; });
    this._set('obj', g.director?.objective || g.story.objective, (v) => { el.obj.textContent = v; });
    this._set('modeLine', g.director?.line || '', (v) => { el.modeLine.textContent = v; el.modeLine.classList.toggle('on', !!v); });
    this._set('frag', g.weapons.frags, (v) => { el.frag.innerHTML = `<span class="frag-ico">${weaponIconSvg('frag')}</span>FRAG ${'●'.repeat(Math.max(0, v)) || '—'}`; });
    const zone = g.world.zoneAt(g.player.pos.z);
    this.zone = zone;
    this._set('zone', zone, (z) => {
      el.zone.textContent = ZONES[z] || 'DISTRICT';
      el.compass.querySelectorAll('[data-z]').forEach((s) => s.classList.toggle('on', s.dataset.z === z));
    });
    this._set('heat', `${g.heat.level}|${g.settings.colorblind ? 1 : 0}`, () => {
      el.heat.className = `heat${g.settings.colorblind ? ' cb' : ''}`;
      el.heat.innerHTML = [0, 1, 2].map((i) => `<i class="${g.heat.level > i ? 'on' : ''}"></i>`).join('');
    });
    this._set('hurt', g.health.hurt.toFixed(2), (v) => { el.hurt.style.opacity = v; });
    this._set('ads', g.weapons.ads, (v) => el.ch.classList.toggle('ads', v));
    const spread = Math.round(10 + g.weapons.spread * 220);
    this._set('spread', spread, (v) => {
      el.ch.querySelectorAll('.ch.t').forEach((n) => { n.style.bottom = `${v}px`; });
      el.ch.querySelector('.ch.b').style.top = `${v}px`;
      el.ch.querySelector('.ch.l').style.right = `${v}px`;
      el.ch.querySelector('.ch.r').style.left = `${v}px`;
    });
    if (this.sub) {
      if (this.sub.shown < this.sub.text.length) {
        const before = Math.floor(this.sub.shown);
        this.sub.shown = Math.min(this.sub.text.length, this.sub.shown + dt * 48);
        if (Math.floor(this.sub.shown) !== before) this._renderSub();
      }
      this.subT -= dt;
      if (this.subT <= 0) { this.sub = null; el.sub.textContent = ''; }
    }
    if (this.calloutT > 0) {
      this.calloutT -= dt;
      if (this.calloutT <= 0 && el.aiCallout) el.aiCallout.classList.add('hidden');
    }
    this.updateBoss(g.npcs?.activeBoss?.());
    if (this.noteT > 0) {
      this.noteT -= dt;
      if (this.noteT <= 0) el.notify.textContent = '';
    }
    this._set('hudScale', g.settings.hudScale, (v) => document.documentElement.style.setProperty('--hud', String(v)));
  }
}
