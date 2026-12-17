import assert from 'node:assert/strict';
import { PROFILES, resolveProfile, applyLightBudget, detectEnv, createAdaptiveScale } from './Quality.js';
import { moveFromStick, lookFromStick, stickAxis } from './padmap.js';
import { WEAPONS } from '../weapons/defs.js';
import { pullTrigger } from '../weapons/trigger.js';

const desktop = { mobile: false, strong: true };
const phone = { mobile: true, apk: true, strong: false };
const strongPhone = { mobile: true, apk: true, strong: true };

assert.equal(resolveProfile({ quality: 'auto', reducedFx: false }, desktop).id, 'ultra');
assert.equal(resolveProfile({ quality: 'auto', reducedFx: false }, phone).id, 'mobile');
assert.equal(resolveProfile({ quality: 'auto', reducedFx: false }, strongPhone).id, 'high');
assert.equal(resolveProfile({ quality: 'ultra', reducedFx: false }, phone).id, 'ultra');
assert.equal(resolveProfile({ quality: 'ultra', reducedFx: true }, desktop).id, 'mobile');
assert.equal(PROFILES.ultra.shadow, 2048);
assert.equal(PROFILES.ultra.dpr, 2);
assert.equal(PROFILES.ultra.fog, 0.0042);
assert.equal(PROFILES.high.fog, 0.007);
assert.equal(PROFILES.ultra.bloomThreshold, 0.92);
assert.equal(PROFILES.mobile.fog, 0.011);
assert.ok(PROFILES.ultra.lights > PROFILES.mobile.lights);

const up = moveFromStick(0, -1);
assert.ok(up.z < -0.9, `stick up must be forward (negative z), got ${up.z}`);
const back = moveFromStick(0, 1);
assert.ok(back.z > 0.9, 'stick down must be backward (positive z)');
const right = moveFromStick(1, 0);
assert.ok(right.x > 0.9, 'stick right must strafe right');
const left = moveFromStick(-1, 0);
assert.ok(left.x < -0.9, 'stick left must strafe left');
assert.equal(stickAxis(0.1), 0, 'deadzone');

const lookRight = lookFromStick(1, 0, 1, 1);
assert.ok(lookRight.x > 0, 'stick right must be positive look.x (same sign as mouse-right)');
const lookDown = lookFromStick(0, 1, 1, 1);
assert.ok(lookDown.y > 0, 'stick down must be positive look.y (same sign as mouse-down)');

assert.equal(pullTrigger('auto', true, true), true);
assert.equal(pullTrigger('semi', true, true), false);
assert.equal(pullTrigger('semi', true, false), true);
assert.equal(pullTrigger('semi', false, true), false);

const ids = WEAPONS.map((w) => w.id);
// v2.1: the five slice guns keep slots 1-5; the armory guns follow on 6-8.
assert.deepEqual(ids, ['vpr9', 'rh47', 'kestrel', 'haul12', 'nord6', 'splice3', 'braka60', 'hush22']);
const shot = WEAPONS.find((w) => w.id === 'haul12');
const dmr = WEAPONS.find((w) => w.id === 'nord6');
const smg = WEAPONS.find((w) => w.id === 'vpr9');
assert.equal(shot.mode, 'semi');
assert.ok(shot.pellets >= 8);
assert.equal(dmr.mode, 'semi');
assert.ok(dmr.range > smg.range);
assert.ok(dmr.spreadAds < smg.spreadAds);
assert.equal(smg.mode, 'auto');
assert.equal(WEAPONS.find((w) => w.id === 'kestrel').mode, 'semi');

const lights = [3.2, 1, 6, 0.4].map((intensity, i) => ({
  intensity,
  visible: true,
  position: { x: i * 10, y: 4, z: 0 },
  userData: { keep: i === 2 },
}));
const game = { player: { pos: { x: 0, y: 0, z: 0 } }, lights: { points: lights } };
applyLightBudget(game, 2);
assert.equal(lights[2].intensity, 6, 'landmark intensity restored');
assert.equal(lights[2].visible, true);
const on = lights.filter((l) => l.visible);
assert.equal(on.length, 2);
applyLightBudget(game, 24);
assert.equal(lights.filter((l) => l.visible).length, 4);
assert.equal(lights[1].intensity, 1, 'a zeroed fill light comes back at its authored intensity');

// Mobile presets stay cheap: no chroma / lens rain passes, smaller bloom target, adaptive scale on.
assert.equal(PROFILES.mobile.chroma, 0);
assert.equal(PROFILES.mobile.lensRain, 0);
assert.ok(PROFILES.mobile.bloomScale <= 0.5);
assert.equal(PROFILES.mobile.adaptive, true);
assert.equal(PROFILES.ultra.adaptive, false);
assert.ok(PROFILES.ultra.lensRain > 0 && PROFILES.ultra.chroma > 0);

const mm = (coarse) => (q) => ({ matches: q === '(pointer: coarse)' ? coarse : false });
const capEnv = detectEnv({ navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14; wv)' }, matchMedia: mm(true), location: { search: '' } });
assert.equal(capEnv.apk, true);
assert.equal(capEnv.mobile, true);
const nativeEnv = detectEnv({ navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14)' }, Capacitor: { isNativePlatform: () => true }, matchMedia: mm(false), location: { search: '' } });
assert.equal(nativeEnv.apk, true, 'Capacitor.isNativePlatform() counts as APK');
const electronEnv = detectEnv({ navigator: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Electron/45.2.3' }, matchMedia: mm(true), location: { search: '' } });
assert.equal(electronEnv.mobile, false, 'Electron shell is desktop even with a touch screen');
assert.equal(resolveProfile({ quality: 'auto' }, electronEnv).id, 'ultra');

const ad = createAdaptiveScale(PROFILES.mobile, 30);
for (let i = 0; i < 240; i++) ad.update(0.05); // 20 fps for 12 s
assert.equal(ad.scale, PROFILES.mobile.minScale, 'slow frames drop to the floor');
for (let i = 0; i < 3600; i++) ad.update(0.012); // 83 fps for 43 s (0.05 per 4 s)
assert.equal(ad.scale, 1, 'fast frames climb back to full scale');
const fixed = createAdaptiveScale(PROFILES.ultra, 30);
for (let i = 0; i < 240; i++) fixed.update(0.05);
assert.equal(fixed.scale, 1, 'ULTRA never rescales on its own');

// Immersive layer: every preset defines every field, costs fall from ULTRA to MOBILE.
const IMMERSIVE = ['envProbe', 'probeSize', 'shafts', 'ripples', 'wetNormals', 'neonFlicker', 'rim', 'impactParticles', 'ambience'];
for (const p of Object.values(PROFILES)) {
  for (const k of IMMERSIVE) assert.ok(p[k] !== undefined, `${p.id}.${k} missing`);
}
assert.equal(PROFILES.mobile.envProbe, 0, 'no live reflection probe on MOBILE / APK');
assert.equal(PROFILES.medium.envProbe, 0);
assert.ok(PROFILES.ultra.envProbe > 0 && PROFILES.ultra.envProbe <= PROFILES.high.envProbe, 'ULTRA refreshes reflections at least as often as HIGH');
assert.equal(PROFILES.mobile.shafts, false, 'light cones off on MOBILE / APK');
assert.equal(PROFILES.mobile.ripples, 0, 'no puddle ripple shader work on MOBILE / APK');
assert.equal(PROFILES.mobile.wetNormals, 0);
const order = ['ultra', 'high', 'medium', 'mobile'];
for (let i = 1; i < order.length; i++) {
  const a = PROFILES[order[i - 1]];
  const b = PROFILES[order[i]];
  assert.ok(b.impactParticles <= a.impactParticles, `${b.id} impact particles <= ${a.id}`);
  assert.ok(b.ripples <= a.ripples && b.wetNormals <= a.wetNormals && b.neonFlicker <= a.neonFlicker);
  assert.ok(b.probeSize <= a.probeSize);
}

const SECOND = ['charDetail', 'ao', 'dof', 'motionBlur', 'dressing', 'skyline'];
for (const p of Object.values(PROFILES)) for (const k of SECOND) assert.ok(p[k] !== undefined, `${p.id}.${k} missing`);
assert.equal(PROFILES.mobile.ao, 0, 'MOBILE must not run GTAO');
assert.equal(PROFILES.mobile.dof, false, 'MOBILE must not run DOF');
assert.equal(PROFILES.mobile.motionBlur, 0, 'MOBILE must not run motion blur');
assert.equal(PROFILES.mobile.charDetail, 0, 'MOBILE uses light character meshes');
assert.ok(PROFILES.mobile.dressing < PROFILES.ultra.dressing && PROFILES.mobile.skyline < PROFILES.ultra.skyline);

// Cinematic realism pass: every tier defines the new fields, strength falls with the tier.
const CINE = ['wetEnv', 'bgBlur', 'shadowSoft', 'muzzle', 'cinematic'];
for (const p of Object.values(PROFILES)) for (const k of CINE) assert.ok(p[k] !== undefined, `${p.id}.${k} missing`);
for (let i = 1; i < order.length; i++) {
  const a = PROFILES[order[i - 1]];
  const b = PROFILES[order[i]];
  assert.ok(b.wetEnv <= a.wetEnv && b.muzzle <= a.muzzle && b.cinematic <= a.cinematic, `${b.id} cinematic strength <= ${a.id}`);
  assert.ok(b.bgBlur >= a.bgBlur, `${b.id} sky at least as blurred as ${a.id}`);
}
assert.ok(PROFILES.ultra.wetEnv > 1, 'ULTRA boosts wet-surface reflections');
assert.ok(PROFILES.mobile.cinematic < 0.5, 'MOBILE keeps hitstop/shake subtle');
console.log('quality + pad + trigger + env + adaptive + immersive + second-pass + cinematic self-test ok');
