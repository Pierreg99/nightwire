import { MODES, modeById, formatTime } from '../modes/rules.mjs';
import { saveProfile, levelFor, buyWeapon, buyUpgrade, buyFrag, upgradeCost, tierOf, UPGRADE_STATS, MAX_TIER, FRAG_COST, fragCapacity, applyUpgrades } from '../modes/progression.mjs';
import { WEAPONS, KNIFE, fireLabel } from '../weapons/defs.js';
import { weaponIconSvg } from '../weapons/weaponIcons.mjs';

const STAT_LABEL = { damage: 'DMG', mag: 'MAG', handling: 'HANDLING' };

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function bestText(p, id) {
  const b = p.best[id];
  if (!b) return 'NO RECORD';
  if (id === 'survival') return 'BEST · WAVE ' + b.wave + ' · ' + (b.score || 0).toLocaleString('en-US');
  if (id === 'contract') return 'BEST · ' + formatTime(b.time);
  if (id === 'story') return 'CLEARED ×' + b.clears;
  return 'BEST · ' + b.kills + ' KILLS';
}

/** Title screen: profile strip, mode cards, deploy, armory. Keyboard ← → / A D, pad LB RB, Enter / A deploys. */
export class MainMenu {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('menu');
    this.cards = document.getElementById('mode-cards');
    this.deploy = document.getElementById('btn-jack');
    this.armory = document.getElementById('armory');
    const p = game.profile;
    this.selected = MODES.some((m) => m.id === p.lastMode) ? p.lastMode : 'story';
    document.getElementById('btn-armory').onclick = () => this.openArmory();
    document.getElementById('btn-armory-close').onclick = () => this.closeArmory();
    this.render();
  }

  select(id) {
    this.selected = modeById(id).id;
    this.game.audio?.ui?.();
    this.render();
    return this.selected;
  }

  cycle(step) {
    const i = MODES.findIndex((m) => m.id === this.selected);
    this.select(MODES[(i + step + MODES.length) % MODES.length].id);
  }

  onKey(e) {
    if (this.armoryOpen) {
      if (e.code === 'Escape') this.closeArmory();
      return;
    }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.cycle(-1);
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.cycle(1);
    if (e.code === 'Enter') this.game.jackIn();
    if (e.code === 'KeyU') this.openArmory();
  }

  render() {
    const p = this.game.profile;
    const lv = levelFor(p.xp);
    document.getElementById('prof-level').textContent = 'LVL ' + lv.level;
    document.getElementById('prof-xp').textContent = lv.into + ' / ' + lv.need + ' XP';
    document.getElementById('prof-cr').textContent = p.credits.toLocaleString('en-US') + ' CR';
    document.getElementById('prof-bar').style.width = Math.round((lv.into / lv.need) * 100) + '%';
    this.cards.textContent = '';
    for (const m of MODES) {
      const b = el('button', 'mode-card' + (m.id === this.selected ? ' on' : ''));
      b.type = 'button';
      b.dataset.mode = m.id;
      b.append(el('span', 'mc-tag', m.tag), el('span', 'mc-name', m.name), el('span', 'mc-blurb', m.blurb), el('span', 'mc-best', bestText(p, m.id)));
      b.onclick = () => this.select(m.id);
      b.ondblclick = () => { this.select(m.id); this.game.jackIn(); };
      this.cards.append(b);
    }
    this.deploy.textContent = 'DEPLOY · ' + modeById(this.selected).name;
  }

  openArmory() {
    this.armoryOpen = true;
    this.armory.classList.remove('hidden');
    this.renderArmory();
  }

  closeArmory() {
    this.armoryOpen = false;
    this.armory.classList.add('hidden');
    this.game.weapons.refresh();
    this.render();
  }

  _buy(fn) {
    const r = fn();
    if (r.ok) {
      saveProfile(globalThis.localStorage, this.game.profile);
      this.game.audio?.objective?.();
    } else this.flash = r.reason;
    this.renderArmory();
  }

  renderArmory() {
    const p = this.game.profile;
    document.getElementById('arm-credits').textContent = p.credits.toLocaleString('en-US') + ' CR';
    document.getElementById('arm-note').textContent = this.flash ? this.flash.toUpperCase() : 'Credits come from every finished run. Upgrades: +8 % damage, +15 % mag, −8 % reload / −10 % spread per tier.';
    this.flash = '';
    const list = document.getElementById('arm-list');
    list.textContent = '';
    const max = { damage: 0, rpm: 0, range: 0, mag: 0 };
    const eff = WEAPONS.map((w) => applyUpgrades(w, p.upgrades[w.id]));
    for (const w of eff) {
      max.damage = Math.max(max.damage, w.damage * (w.pellets || 1));
      max.rpm = Math.max(max.rpm, w.rpm);
      max.range = Math.max(max.range, w.range);
      max.mag = Math.max(max.mag, w.mag);
    }
    WEAPONS.forEach((base, i) => {
      const w = eff[i];
      const owned = p.owned.includes(base.id);
      const row = el('div', 'arm-row' + (owned ? '' : ' locked'));
      const head = el('div', 'arm-head');
      const ico = el('div', 'arm-ico');
      ico.innerHTML = weaponIconSvg(base.id);
      const meta = el('div', 'arm-meta');
      meta.append(el('b', null, (i + 1) + ' · ' + w.name), el('span', null, w.label + ' · ' + fireLabel(w) + (w.silent ? ' · SILENT' : '')));
      head.append(ico, meta);
      const bars = el('div', 'arm-bars');
      const bar = (k, v, m, txt) => {
        const r = el('div', 'arm-bar');
        const fill = el('i');
        fill.style.width = Math.round((v / m) * 100) + '%';
        const track = el('em');
        track.append(fill);
        r.append(el('span', null, k), track, el('small', null, txt));
        bars.append(r);
      };
      bar('DMG', w.damage * (w.pellets || 1), max.damage, (w.pellets ? w.pellets + '×' : '') + Math.round(w.damage));
      bar('RATE', w.rpm, max.rpm, w.rpm + ' RPM');
      bar('RANGE', w.range, max.range, w.range + ' M');
      bar('MAG', w.mag, max.mag, String(w.mag));
      row.append(head, bars);
      const act = el('div', 'arm-act');
      if (!owned) {
        const b = el('button', 'btn-ghost', 'UNLOCK · ' + base.price + ' CR');
        b.disabled = p.credits < base.price;
        b.onclick = () => this._buy(() => buyWeapon(p, base.id));
        act.append(b);
      } else {
        for (const s of UPGRADE_STATS) {
          const t = tierOf(p, base.id, s);
          const cost = upgradeCost(p, base.id, s);
          const b = el('button', 'btn-ghost up', STAT_LABEL[s] + ' ' + '●'.repeat(t) + '○'.repeat(MAX_TIER - t) + (cost ? ' · ' + cost : ' · MAX'));
          b.disabled = cost == null || p.credits < cost;
          b.onclick = () => this._buy(() => buyUpgrade(p, base.id, s));
          act.append(b);
        }
      }
      row.append(act);
      list.append(row);
    });
    const frag = el('div', 'arm-row');
    const fh = el('div', 'arm-head');
    const fico = el('div', 'arm-ico');
    fico.innerHTML = weaponIconSvg('frag');
    const fmeta = el('div', 'arm-meta');
    fmeta.append(el('b', null, 'Q · KNOT FRAG'), el('span', null, 'THROWABLE · CARRY ' + fragCapacity(p)));
    fh.append(fico, fmeta);
    const fa = el('div', 'arm-act');
    const next = FRAG_COST[p.fragTier];
    const fb = el('button', 'btn-ghost up', next ? 'CARRY +1 · ' + next + ' CR' : 'CARRY · MAX');
    fb.disabled = !next || p.credits < next;
    fb.onclick = () => this._buy(() => buyFrag(p));
    fa.append(fb);
    frag.append(fh, fa);
    list.append(frag);
    const axeRow = el('div', 'arm-row');
    const ah = el('div', 'arm-head');
    const aico = el('div', 'arm-ico');
    aico.innerHTML = weaponIconSvg('axe');
    const ameta = el('div', 'arm-meta');
    ameta.append(el('b', null, 'V · ' + KNIFE.name), el('span', null, 'MELEE HATCHET · DMG ' + KNIFE.damage + ' · EQUIPPED'));
    ah.append(aico, ameta);
    axeRow.append(ah);
    list.append(axeRow);
  }
}
