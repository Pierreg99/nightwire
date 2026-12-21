/**
 * NIGHTWIRE v2.6.0 — Pure Deterministic Tactical Enemy AI (no DOM, no three.js).
 * Provides squad role assignment, cover selection & LOS protection scoring,
 * flanking arc computation, KNOT FRAG grenade evasion, and a clean cover state machine.
 */

export const TACTICAL_ROLES = ['suppressor', 'flanker_left', 'flanker_right', 'rusher'];

export const TACTICAL_STATES = ['advance', 'seek_cover', 'in_cover', 'peek_fire', 'flank', 'evade'];

/**
 * Assign distinct squad roles so hostiles coordinate instead of clumping in a conga line.
 */
export function assignSquadRoles(npcs) {
  let slot = 0;
  for (const n of npcs) {
    if (!n || !n.alive || !n.hostile || n.type === 'civil' || n.type === 'dummy') continue;
    if (n.isBoss || n.key === 'boss' || n.type === 'heavy' || n.key === 'heavy') {
      n.tacRole = 'suppressor';
    } else if (n.key === 'runner' || n.type === 'street') {
      n.tacRole = 'rusher';
    } else {
      const cycle = ['suppressor', 'flanker_left', 'flanker_right'];
      n.tacRole = cycle[slot % cycle.length];
      slot++;
    }
  }
}

/**
 * Given a rectangular obstacle { x, z, w, d } and the player's position,
 * compute the protected far-side cover spot + left/right peek positions.
 */
export function candidateCoverSpot(obs, playerPos, margin = 1.05) {
  const dx = obs.x - playerPos.x;
  const dz = obs.z - playerPos.z;
  const len = Math.hypot(dx, dz) || 1;
  const nx = dx / len;
  const nz = dz / len;
  const halfX = (obs.w || 2) * 0.5 + margin;
  const halfZ = (obs.d || 2) * 0.5 + margin;
  // Project outward onto the far face opposite the player
  const coverX = obs.x + nx * halfX;
  const coverZ = obs.z + nz * halfZ;
  // Perpendicular vector for peeking out around the edge
  const px = -nz;
  const pz = nx;
  const peekSide = ((Math.round(obs.x + obs.z) & 1) === 0) ? 1 : -1;
  const peekDist = Math.max(halfX, halfZ) * 0.65 + 0.7;
  return {
    x: coverX,
    z: coverZ,
    peekX: coverX + px * peekSide * peekDist,
    peekZ: coverZ + pz * peekSide * peekDist,
    obsX: obs.x,
    obsZ: obs.z,
  };
}

/**
 * Score a candidate cover spot: rewards far-side protection, ideal combat range (8–22m),
 * proximity to NPC, and penalizes spots already claimed by squadmates.
 */
export function scoreCoverSpot(spot, npcPos, playerPos, occupiedSpots = []) {
  const distPlayer = Math.hypot(spot.x - playerPos.x, spot.z - playerPos.z);
  const distNpc = Math.hypot(spot.x - npcPos.x, spot.z - npcPos.z);
  if (distPlayer < 4.5 || distPlayer > 36) return -100;

  // Verify far-side protection: obstacle center must lie closer to player than cover spot
  const obsToPlayer = Math.hypot(spot.obsX - playerPos.x, spot.obsZ - playerPos.z);
  const protectedScore = distPlayer > obsToPlayer + 0.35 ? 35 : -25;

  // Ideal combat range around 13m from player
  const rangeScore = Math.max(0, 26 - Math.abs(distPlayer - 13) * 1.4);
  // Prefer reachable nearby cover
  const travelScore = Math.max(0, 20 - distNpc * 0.9);

  // Heavy penalty if another NPC is already using this cover spot
  let crowdPenalty = 0;
  for (const occ of occupiedSpots) {
    if (!occ) continue;
    const d = Math.hypot(spot.x - occ.x, spot.z - occ.z);
    if (d < 2.2) crowdPenalty += 60;
    else if (d < 4.0) crowdPenalty += 18;
  }

  return protectedScore + rangeScore + travelScore - crowdPenalty;
}

/**
 * Select the best available cover spot from world obstacles (containers, crates, cover blocks).
 */
export function selectBestCover(npcPos, playerPos, obstacles, occupiedSpots = []) {
  if (!obstacles || !obstacles.length) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const obs of obstacles) {
    if (!obs || (obs.h != null && obs.h < 0.85)) continue;
    const spot = candidateCoverSpot(obs, playerPos);
    const s = scoreCoverSpot(spot, npcPos, playerPos, occupiedSpots);
    if (s > bestScore) {
      bestScore = s;
      best = { ...spot, score: s };
    }
  }
  return bestScore > 10 ? best : null;
}

/**
 * Compute a wide left (-1) or right (+1) flanking waypoint around the player.
 */
export function computeFlankTarget(npcPos, playerPos, side = 1, radius = 11) {
  const dx = npcPos.x - playerPos.x;
  const dz = npcPos.z - playerPos.z;
  const baseAngle = Math.atan2(dz, dx);
  const swing = (side >= 0 ? 1 : -1) * (Math.PI * 0.34); // ~61 deg arc
  const targetAngle = baseAngle + swing;
  return {
    x: playerPos.x + Math.cos(targetAngle) * radius,
    z: playerPos.z + Math.sin(targetAngle) * radius,
  };
}

/**
 * Check if any live grenade threatens the NPC; returns an escape direction away from the blast.
 */
export function checkGrenadeThreat(npcPos, grenades, dangerRadius = 7.2) {
  if (!grenades || !grenades.length) return { evade: false, dirX: 0, dirZ: 0, dist: Infinity };
  let nearest = Infinity;
  let gPos = null;
  for (const g of grenades) {
    const p = g.mesh ? g.mesh.position : g;
    if (!p) continue;
    const d = Math.hypot(npcPos.x - p.x, npcPos.z - p.z);
    if (d < nearest) {
      nearest = d;
      gPos = p;
    }
  }
  if (!gPos || nearest > dangerRadius) return { evade: false, dirX: 0, dirZ: 0, dist: nearest };
  const dx = npcPos.x - gPos.x;
  const dz = npcPos.z - gPos.z;
  const len = Math.hypot(dx, dz) || 1;
  return { evade: true, dirX: dx / len, dirZ: dz / len, dist: nearest };
}

/**
 * Pure tactical state machine step for one combat NPC.
 * Returns { state, timer, crouched, allowFire, callout }.
 */
export function stepTacticalState(ctx, dt) {
  const {
    state = 'advance',
    timer = 0,
    role = 'suppressor',
    dist = 15,
    hpRatio = 1,
    suppress = 0,
    hasCover = false,
    atCover = false,
    grenadeThreat = false,
  } = ctx;

  let next = state;
  let t = Math.max(0, timer - dt);
  let callout = null;

  // Highest priority: dodge incoming grenades!
  if (grenadeThreat) {
    if (state !== 'evade') callout = 'GRENADE EVADE';
    return { state: 'evade', timer: 0.9, crouched: false, allowFire: false, callout };
  }

  if (state === 'evade') {
    if (t <= 0) {
      next = hasCover ? 'seek_cover' : 'advance';
      t = 1.6;
    }
    return { state: next, timer: t, crouched: false, allowFire: false, callout };
  }

  // Rushers push aggressively unless heavily suppressed
  if (role === 'rusher') {
    if (suppress > 0.65 && hasCover) {
      return { state: 'seek_cover', timer: 1.5, crouched: false, allowFire: false, callout: null };
    }
    return { state: 'advance', timer: 0.5, crouched: false, allowFire: dist < 24, callout: null };
  }

  // Flankers swing wide around containers when in mid-range and not pinned
  if ((role === 'flanker_left' || role === 'flanker_right') && state === 'advance' && dist < 26 && dist > 6.5 && suppress < 0.45) {
    callout = role === 'flanker_left' ? 'FLANKING LEFT' : 'FLANKING RIGHT';
    return { state: 'flank', timer: 3.0, crouched: false, allowFire: dist < 18, callout };
  }

  if (state === 'flank') {
    if (t <= 0 || suppress > 0.55 || hpRatio < 0.4) {
      next = hasCover ? 'seek_cover' : 'advance';
      t = 1.8;
    }
    return { state: next, timer: t, crouched: false, allowFire: dist < 20, callout };
  }

  // Cover cycle: advance -> seek_cover -> in_cover (crouched) -> peek_fire -> in_cover
  if (state === 'advance') {
    if (hasCover && (dist < 24 || suppress > 0.3 || hpRatio < 0.7)) {
      next = 'seek_cover';
      t = 3.2;
    }
  } else if (state === 'seek_cover') {
    if (atCover) {
      next = 'in_cover';
      t = 1.15 + (hpRatio < 0.5 ? 0.6 : 0);
    } else if (t <= 0 || !hasCover) {
      next = 'advance';
      t = 1.5;
    }
  } else if (state === 'in_cover') {
    if (t <= 0) {
      next = 'peek_fire';
      t = 1.55;
    }
  } else if (state === 'peek_fire') {
    if (t <= 0 || suppress > 0.6) {
      next = atCover ? 'in_cover' : (hasCover ? 'seek_cover' : 'advance');
      t = 1.35;
    }
  }

  return {
    state: next,
    timer: t,
    crouched: next === 'in_cover',
    allowFire: next === 'peek_fire' || next === 'advance' || next === 'flank',
    callout,
  };
}
