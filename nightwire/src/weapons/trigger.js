/** Semi and burst fire on the rising edge (burst then runs its own shot count). Auto fires for the whole hold. */
export function pullTrigger(mode, held, wasHeld) {
  if (mode === 'semi' || mode === 'burst') return held && !wasHeld;
  return !!held;
}
