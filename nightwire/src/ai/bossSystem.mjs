/**
 * NIGHTWIRE v2.6.0 — 3-Phase Harbor Boss System (pure, deterministic, Node-safe).
 * Boss: WARDEN KRAUSE // DOCK ENFORCER
 *   Phase 1 (100%–65%): Armored Advance & Suppression (heavy armor body reduction, 2.1x weak-point crit)
 *   Phase 2 (65%–30%):  Squad Flank & Barrage (spawns flankers + telegraphed shock/frag arc grenades)
 *   Phase 3 (<30%):     Overdrive Enrage (laser-telegraphed heavy suppression sweep + aggressive push)
 */

export const BOSS_DEF = {
  id: 'warden_krause',
  name: 'WARDEN KRAUSE',
  title: 'DOCK ENFORCER',
  maxHp: 1400,
  bodyArmorMult: 0.78,
  weakPointMult: 2.1,
  rewardScore: 2500,
  rewardCredits: 600,
  phases: [
    { id: 1, roman: 'I', label: 'ARMORED ADVANCE', threshold: 1.0, fireRateScale: 1.0, speedScale: 1.0, visorColor: 0xff9e3d },
    { id: 2, roman: 'II', label: 'FLANK & BARRAGE', threshold: 0.65, fireRateScale: 1.2, speedScale: 1.12, visorColor: 0xff4b2b },
    { id: 3, roman: 'III', label: 'OVERDRIVE ENRAGE', threshold: 0.30, fireRateScale: 1.5, speedScale: 1.28, visorColor: 0xff143c },
  ],
};

export function bossPhaseFor(hp, maxHp = BOSS_DEF.maxHp) {
  const ratio = Math.max(0, Math.min(1, (hp || 0) / Math.max(1, maxHp)));
  if (ratio <= 0.30) return BOSS_DEF.phases[2];
  if (ratio <= 0.65) return BOSS_DEF.phases[1];
  return BOSS_DEF.phases[0];
}

export function createBossState(maxHp = BOSS_DEF.maxHp) {
  return {
    id: BOSS_DEF.id,
    name: BOSS_DEF.name,
    title: BOSS_DEF.title,
    hp: maxHp,
    maxHp,
    phase: 1,
    phaseLabel: BOSS_DEF.phases[0].label,
    phaseRoman: 'I',
    alive: true,
    reinforcementsCalled: false,
    barrageCd: 4.5,
    laserState: 'idle', // 'idle' | 'telegraph' | 'sweep'
    laserTimer: 0,
    laserCd: 3.5,
    weakFlashT: 0,
  };
}

/**
 * Apply damage to the boss, computing weak-point crit multiplier & phase transitions.
 */
export function applyBossDamage(state, rawDmg, weakPoint = false) {
  if (!state.alive) return { applied: 0, phaseChanged: false, defeated: false, weakPoint: false };
  const mult = weakPoint ? BOSS_DEF.weakPointMult : BOSS_DEF.bodyArmorMult;
  const applied = Math.max(1, Math.round(rawDmg * mult));
  state.hp = Math.max(0, state.hp - applied);
  if (weakPoint) state.weakFlashT = 0.28;

  const prevPhase = state.phase;
  const nextP = bossPhaseFor(state.hp, state.maxHp);
  state.phase = nextP.id;
  state.phaseLabel = nextP.label;
  state.phaseRoman = nextP.roman;
  const phaseChanged = state.phase !== prevPhase;

  const defeated = state.hp <= 0;
  if (defeated) {
    state.alive = false;
    state.laserState = 'idle';
  }
  return { applied, phaseChanged, newPhase: state.phase, defeated, weakPoint };
}

/**
 * Step boss special abilities (Phase 2 shock-grenade barrage & Phase 3 laser-telegraphed sweep).
 * Returns actions to execute in the 3D scene: { callFlankers, launchBarrage, laserAction }.
 */
export function stepBossAbility(state, dt, distToPlayer = 18) {
  const out = { callFlankers: false, launchBarrage: false, laserAction: null };
  if (!state.alive) return out;
  state.weakFlashT = Math.max(0, (state.weakFlashT || 0) - dt);

  // Phase 2+: one-time squad flanker reinforcement call + periodic telegraphed shock-grenade barrage
  if (state.phase >= 2) {
    if (!state.reinforcementsCalled) {
      state.reinforcementsCalled = true;
      out.callFlankers = true;
    }
    state.barrageCd -= dt;
    if (state.barrageCd <= 0 && distToPlayer > 5 && distToPlayer < 36) {
      state.barrageCd = state.phase === 3 ? 5.2 : 6.4;
      out.launchBarrage = true;
    }
  }

  // Phase 3: Laser-telegraphed heavy suppression sweep
  if (state.phase >= 3) {
    if (state.laserState === 'idle') {
      state.laserCd -= dt;
      if (state.laserCd <= 0 && distToPlayer < 34) {
        state.laserState = 'telegraph';
        state.laserTimer = 1.15; // Clear 1.15s crimson laser lock-on telegraph!
        out.laserAction = 'telegraph_start';
      }
    } else if (state.laserState === 'telegraph') {
      state.laserTimer -= dt;
      out.laserAction = 'telegraph_hold';
      if (state.laserTimer <= 0) {
        state.laserState = 'sweep';
        state.laserTimer = 1.1; // Heavy rapid suppression sweep
        out.laserAction = 'sweep_start';
      }
    } else if (state.laserState === 'sweep') {
      state.laserTimer -= dt;
      out.laserAction = 'sweep_fire';
      if (state.laserTimer <= 0) {
        state.laserState = 'idle';
        state.laserCd = 4.6;
        out.laserAction = 'sweep_end';
      }
    }
  }
  return out;
}
