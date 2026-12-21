import * as THREE from 'three';
import { boxMesh } from '../world/props.mjs';
import { FPArms } from './FPArms.mjs';
import { weaponSpecFor } from './weaponSpecs.mjs';

function presentHeld(root) {
  root.frustumCulled = false;
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false;
    o.receiveShadow = false;
    o.frustumCulled = false;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) if (m) m.fog = false;
  });
  return root;
}

function cyl(rT, rB, len, mat, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, len, seg), mat);
  m.rotation.x = Math.PI / 2;
  return m;
}

function addPicatinny(parent, y, zStart, zEnd, darkMat, steelMat) {
  const len = Math.abs(zEnd - zStart);
  const zMid = (zStart + zEnd) * 0.5;
  const base = boxMesh(0.022, 0.008, len, darkMat);
  base.position.set(0, y, zMid);
  parent.add(base);
  const teeth = Math.max(3, Math.floor(len / 0.022));
  for (let i = 0; i < teeth; i++) {
    const t = boxMesh(0.024, 0.005, 0.009, steelMat);
    t.position.set(0, y + 0.0055, zStart - (i + 0.5) * (len / teeth));
    parent.add(t);
  }
}

function addTriggerGuard(parent, y, z, darkMat, steelMat) {
  const bot = boxMesh(0.016, 0.006, 0.052, darkMat);
  bot.position.set(0, y - 0.032, z - 0.022);
  const front = boxMesh(0.016, 0.032, 0.006, darkMat);
  front.position.set(0, y - 0.017, z - 0.046);
  const trig = boxMesh(0.006, 0.022, 0.006, steelMat);
  trig.position.set(0, y - 0.014, z - 0.018);
  trig.rotation.x = -0.35;
  parent.add(bot, front, trig);
}

function addHoloOptic(parent, y, z, darkMat, reticleColor) {
  const grp = new THREE.Group();
  grp.position.set(0, y, z);
  const base = boxMesh(0.03, 0.012, 0.064, darkMat);
  const wallL = boxMesh(0.005, 0.032, 0.052, darkMat); wallL.position.set(-0.015, 0.02, 0);
  const wallR = boxMesh(0.005, 0.032, 0.052, darkMat); wallR.position.set(0.015, 0.02, 0);
  const hood = boxMesh(0.034, 0.005, 0.046, darkMat); hood.position.set(0, 0.036, 0);
  const lens = new THREE.Mesh(
    new THREE.PlaneGeometry(0.024, 0.024),
    new THREE.MeshBasicMaterial({ color: reticleColor, transparent: true, opacity: 0.14, side: THREE.DoubleSide }),
  );
  lens.position.set(0, 0.02, -0.012);
  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(0.0022, 8, 8),
    new THREE.MeshBasicMaterial({ color: reticleColor }),
  );
  dot.position.set(0, 0.02, -0.011);
  grp.add(base, wallL, wallR, hood, lens, dot);
  parent.add(grp);
}

function addScopeOptic(parent, y, z, darkMat, steelMat, reticleColor) {
  const grp = new THREE.Group();
  grp.position.set(0, y, z);
  const mount1 = boxMesh(0.024, 0.024, 0.016, steelMat); mount1.position.set(0, 0.012, 0.045);
  const mount2 = boxMesh(0.024, 0.024, 0.016, steelMat); mount2.position.set(0, 0.012, -0.045);
  const tube = cyl(0.014, 0.014, 0.22, darkMat, 14); tube.position.set(0, 0.03, 0);
  const obj = cyl(0.021, 0.015, 0.065, darkMat, 16); obj.position.set(0, 0.03, -0.125);
  const ocu = cyl(0.017, 0.015, 0.05, darkMat, 14); ocu.position.set(0, 0.03, 0.11);
  const turretT = cyl(0.008, 0.008, 0.018, steelMat, 10); turretT.rotation.x = 0; turretT.position.set(0, 0.046, 0);
  const turretS = cyl(0.007, 0.007, 0.016, steelMat, 10); turretS.rotation.z = Math.PI / 2; turretS.position.set(0.018, 0.03, 0);
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.014, 14),
    new THREE.MeshBasicMaterial({ color: reticleColor, transparent: true, opacity: 0.24, side: THREE.DoubleSide }),
  );
  lens.position.set(0, 0.03, 0.136);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.002, 8, 8), new THREE.MeshBasicMaterial({ color: reticleColor }));
  dot.position.set(0, 0.03, 0.134);
  grp.add(mount1, mount2, tube, obj, ocu, turretT, turretS, lens, dot);
  parent.add(grp);
}

function addTritiumSights(parent, y, zRear, zFront, darkMat, dotColor) {
  const dotMat = new THREE.MeshBasicMaterial({ color: dotColor });
  const rearL = boxMesh(0.007, 0.014, 0.01, darkMat); rearL.position.set(-0.009, y, zRear);
  const rearR = boxMesh(0.007, 0.014, 0.01, darkMat); rearR.position.set(0.009, y, zRear);
  const dL = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 6, 6), dotMat); dL.position.set(-0.009, y + 0.003, zRear + 0.005);
  const dR = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 6, 6), dotMat); dR.position.set(0.009, y + 0.003, zRear + 0.005);
  const front = boxMesh(0.005, 0.018, 0.008, darkMat); front.position.set(0, y + 0.002, zFront);
  const dF = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 6, 6), dotMat); dF.position.set(0, y + 0.008, zFront + 0.004);
  parent.add(rearL, rearR, dL, dR, front, dF);
}

export function makeViewmodel(skin, weaponDef) {
  const root = new THREE.Group();
  root.userData.arms = new FPArms(root, skin);

  const gun = makeGun(weaponDef, skin);
  gun.name = 'gun';
  gun.position.set(0.15, -0.14, -0.46);
  root.add(gun);

  // Tactical Hatchet / WIRE AXE matching the silhouette reference (pommel seam, handle, bearded blade, rear poll)
  const knife = new THREE.Group();
  knife.name = 'knife';
  const axeMat = new THREE.MeshStandardMaterial({ color: 0x2c3842, metalness: 0.68, roughness: 0.32 });
  const axeEdge = new THREE.MeshStandardMaterial({ color: 0xd8e4ec, metalness: 0.94, roughness: 0.14, envMapIntensity: 1.65 });
  const axeGrip = new THREE.MeshStandardMaterial({ color: 0x9e5830, metalness: 0.06, roughness: 0.68 });
  const handle = boxMesh(0.024, 0.24, 0.032, axeGrip);
  handle.position.set(0, 0, 0);
  const pommel = boxMesh(0.03, 0.036, 0.042, axeMat);
  pommel.position.set(0, -0.145, 0);
  const collar = boxMesh(0.034, 0.068, 0.056, axeMat);
  collar.position.set(0, 0.148, 0);
  const poll = boxMesh(0.026, 0.044, 0.022, axeMat);
  poll.position.set(0, 0.154, 0.042);
  const bShape = new THREE.Shape();
  bShape.moveTo(0, 0.032);
  bShape.quadraticCurveTo(0.072, 0.048, 0.115, 0.062);
  bShape.quadraticCurveTo(0.128, -0.015, 0.088, -0.085);
  bShape.quadraticCurveTo(0.048, -0.055, 0, -0.028);
  bShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bShape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 });
  bladeGeo.center();
  const blade = new THREE.Mesh(bladeGeo, axeMat);
  blade.rotation.y = Math.PI / 2;
  blade.position.set(0, 0.138, -0.068);
  const edge = boxMesh(0.005, 0.132, 0.01, axeEdge);
  edge.position.set(0, 0.132, -0.124);
  edge.rotation.x = 0.18;
  knife.add(handle, pommel, collar, poll, blade, edge);
  knife.position.set(0.16, -0.16, -0.38);
  knife.rotation.set(-0.35, 0.12, 0.08);
  knife.visible = false;
  root.add(knife);

  return presentHeld(root);
}

export function makeGun(def, skin) {
  const g = new THREE.Group();
  const id = def?.id || 'rh47';
  const spec = weaponSpecFor(def);

  // Multi-tone tactical PBR material palette matching the full-color SVG weapon icons
  const baseCol = new THREE.Color(def?.color || skin?.weapon || '#2b343d');
  const gunmetal = new THREE.MeshStandardMaterial({ color: baseCol, metalness: 0.64, roughness: 0.3, envMapIntensity: 1.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x161b22, metalness: 0.54, roughness: 0.4 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9fb0be, metalness: 0.88, roughness: 0.18, envMapIntensity: 1.55 });
  const stainless = new THREE.MeshStandardMaterial({ color: 0xc2cdd6, metalness: 0.9, roughness: 0.16, envMapIntensity: 1.65 });
  const poly = new THREE.MeshStandardMaterial({ color: 0x1f262e, metalness: 0.1, roughness: 0.74 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x96532a, metalness: 0.04, roughness: 0.58 });
  const bakelite = new THREE.MeshStandardMaterial({ color: 0xc85a28, metalness: 0.08, roughness: 0.5 });
  const olive = new THREE.MeshStandardMaterial({ color: 0x4f5f42, metalness: 0.22, roughness: 0.6 });
  const tan = new THREE.MeshStandardMaterial({ color: 0xb89364, metalness: 0.12, roughness: 0.66 });
  const navy = new THREE.MeshStandardMaterial({ color: 0x283a4e, metalness: 0.58, roughness: 0.34 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xe8b84b, metalness: 0.92, roughness: 0.18, envMapIntensity: 1.55 });
  const accent = new THREE.MeshStandardMaterial({
    color: spec.reticleColor, emissive: spec.reticleColor, emissiveIntensity: 1.05, roughness: 0.28,
  });

  // Helper for grip + trigger guard
  const addGrip = (z, y = -0.075, tilt = 0.22, w = 0.034) => {
    const grip = boxMesh(w, 0.115, 0.046, poly);
    grip.position.set(0, y, z);
    grip.rotation.x = tilt;
    const strap = boxMesh(w + 0.004, 0.09, 0.014, dark);
    strap.position.set(0, y + 0.005, z + 0.02);
    strap.rotation.x = tilt;
    g.add(grip, strap);
    addTriggerGuard(g, y + 0.055, z - 0.015, dark, steel);
  };

  if (id === 'vpr9') {
    // VPR-9: Compact tactical PDW/SMG — upper/lower receiver, perforated shroud, holo optic, angled stick mag, folded wire stock, vertical grip
    const upper = boxMesh(0.052, 0.046, 0.26, gunmetal); upper.position.set(0, 0.022, -0.02);
    const lower = boxMesh(0.044, 0.034, 0.21, poly); lower.position.set(0, -0.016, 0.0);
    const shroud = boxMesh(0.046, 0.044, 0.13, dark); shroud.position.set(0, 0.018, -0.2);
    const barrel = cyl(0.011, 0.011, 0.18, steel, 12); barrel.position.set(0, 0.022, -0.22);
    const comp = boxMesh(0.024, 0.026, 0.036, dark); comp.position.set(0, 0.022, -0.305);
    const bolt = boxMesh(0.014, 0.014, 0.058, steel); bolt.position.set(0.028, 0.026, -0.04); bolt.name = 'bolt';
    const charge = boxMesh(0.022, 0.008, 0.01, steel); charge.position.set(-0.032, 0.03, -0.14);
    const mag = boxMesh(0.026, 0.175, 0.038, dark); mag.position.set(0, -0.115, -0.055); mag.rotation.x = -0.14; mag.name = 'mag';
    const fore = cyl(0.012, 0.014, 0.088, poly, 10); fore.rotation.x = 0; fore.position.set(0, -0.046, -0.185);
    // Folded side wire stock
    const stockBar1 = boxMesh(0.008, 0.008, 0.15, steel); stockBar1.position.set(0.029, 0.02, 0.06);
    const stockBar2 = boxMesh(0.008, 0.008, 0.15, steel); stockBar2.position.set(0.029, -0.012, 0.06);
    const butt = boxMesh(0.014, 0.055, 0.022, poly); butt.position.set(0.024, 0.004, 0.135);
    const strip = boxMesh(0.004, 0.006, 0.16, accent); strip.position.set(0.028, 0.01, -0.03);
    g.add(upper, lower, shroud, barrel, comp, bolt, charge, mag, fore, stockBar1, stockBar2, butt, strip);
    addPicatinny(g, 0.048, -0.14, 0.09, dark, steel);
    addHoloOptic(g, 0.052, -0.03, dark, spec.reticleColor);
    addGrip(0.08, -0.075, 0.24);
  } else if (id === 'rh47') {
    // RH-47: Angled tactical AK assault rifle — ribbed dust cover, gas tube, wood handguard, iconic curved banana mag, slant brake, steel bolt
    const rec = boxMesh(0.054, 0.062, 0.28, gunmetal); rec.position.set(0, 0.004, 0.02);
    const cover = boxMesh(0.048, 0.022, 0.25, dark); cover.position.set(0, 0.042, 0.03);
    const handLow = boxMesh(0.05, 0.038, 0.19, wood); handLow.position.set(0, 0.002, -0.21);
    const handTop = boxMesh(0.042, 0.024, 0.16, wood); handTop.position.set(0, 0.032, -0.2);
    const gasTube = cyl(0.01, 0.01, 0.22, dark, 10); gasTube.position.set(0, 0.042, -0.24);
    const gasBlock = boxMesh(0.022, 0.038, 0.026, dark); gasBlock.position.set(0, 0.03, -0.35);
    const barrel = cyl(0.012, 0.013, 0.34, dark, 12); barrel.position.set(0, 0.016, -0.36);
    const brake = cyl(0.016, 0.014, 0.045, steel, 10); brake.position.set(0, 0.016, -0.545);
    const fSightBase = boxMesh(0.016, 0.045, 0.02, dark); fSightBase.position.set(0, 0.042, -0.49);
    const bolt = boxMesh(0.014, 0.018, 0.095, steel); bolt.position.set(0.03, 0.024, -0.02); bolt.name = 'bolt';
    const boltHandle = boxMesh(0.024, 0.009, 0.012, steel); boltHandle.position.set(0.042, 0.024, -0.05); bolt.add(boltHandle);
    // Curved banana magazine (3 angled segments)
    const mag = new THREE.Group(); mag.name = 'mag'; mag.position.set(0, -0.04, -0.05);
    const m1 = boxMesh(0.032, 0.08, 0.058, dark); m1.position.set(0, -0.035, 0); m1.rotation.x = -0.1;
    const m2 = boxMesh(0.031, 0.08, 0.056, dark); m2.position.set(0, -0.105, -0.015); m2.rotation.x = -0.28;
    const m3 = boxMesh(0.03, 0.065, 0.054, gunmetal); m3.position.set(0, -0.165, -0.042); m3.rotation.x = -0.46;
    mag.add(m1, m2, m3);
    // Wood stock
    const stock = boxMesh(0.04, 0.068, 0.22, wood); stock.position.set(0, -0.014, 0.25); stock.rotation.x = -0.08;
    const buttPad = boxMesh(0.042, 0.078, 0.018, poly); buttPad.position.set(0, -0.022, 0.36);
    g.add(rec, cover, handLow, handTop, gasTube, gasBlock, barrel, brake, fSightBase, bolt, mag, stock, buttPad);
    addTritiumSights(g, 0.058, 0.08, -0.49, dark, spec.reticleColor);
    addGrip(0.11, -0.075, 0.25);
  } else if (id === 'kestrel') {
    // KESTREL: Heavy tactical .45 sidearm — beveled reciprocating slide with serrations, under-rail light, 3-dot tritium sights
    const frame = boxMesh(0.036, 0.032, 0.19, poly); frame.position.set(0, 0.004, -0.015);
    const slide = new THREE.Group(); slide.name = 'bolt'; slide.position.set(0, 0.034, -0.02);
    const slBody = boxMesh(0.038, 0.034, 0.205, stainless);
    const slTop = boxMesh(0.03, 0.008, 0.202, steel); slTop.position.set(0, 0.018, 0);
    for (let i = 0; i < 4; i++) {
      const ser = boxMesh(0.04, 0.024, 0.004, dark); ser.position.set(0, 0, 0.055 + i * 0.01);
      slide.add(ser);
    }
    slide.add(slBody, slTop);
    const barrel = cyl(0.009, 0.009, 0.09, steel, 12); barrel.position.set(0, 0.032, -0.095);
    const tacLight = cyl(0.012, 0.012, 0.068, dark, 10); tacLight.position.set(0, -0.018, -0.078);
    const lightLens = new THREE.Mesh(new THREE.CircleGeometry(0.01, 10), new THREE.MeshBasicMaterial({ color: 0xa6f6ff }));
    lightLens.rotation.y = Math.PI; lightLens.position.set(0, -0.018, -0.113);
    const mag = boxMesh(0.026, 0.115, 0.038, dark); mag.position.set(0, -0.072, 0.048); mag.rotation.x = 0.22; mag.name = 'mag';
    g.add(frame, slide, barrel, tacLight, lightLens, mag);
    addTritiumSights(g, 0.056, 0.068, -0.105, dark, spec.reticleColor);
    addGrip(0.048, -0.066, 0.24, 0.034);
  } else if (id === 'haul12') {
    // HAUL-12: Pump-action 12G shotgun — heavy steel receiver, barrel + underbarrel tube, perforated heat shield, ribbed pump forend, walnut stock
    const rec = boxMesh(0.056, 0.072, 0.24, gunmetal); rec.position.set(0, 0.006, 0.03);
    const barrel = cyl(0.016, 0.016, 0.44, dark, 14); barrel.position.set(0, 0.026, -0.29);
    const tube = cyl(0.014, 0.014, 0.39, steel, 12); tube.position.set(0, -0.004, -0.26);
    const clamp = boxMesh(0.034, 0.046, 0.018, dark); clamp.position.set(0, 0.012, -0.42);
    // Perforated heat shield on top of barrel
    const shield = cyl(0.019, 0.019, 0.3, dark, 12); shield.position.set(0, 0.032, -0.24);
    const bolt = boxMesh(0.01, 0.024, 0.075, steel); bolt.position.set(0.03, 0.018, 0.0); bolt.name = 'bolt';
    // Ribbed pump forend (cycles on shot!)
    const pump = new THREE.Group(); pump.name = 'pump'; pump.position.set(0, -0.006, -0.23);
    const pCore = cyl(0.026, 0.026, 0.16, wood, 12);
    pump.add(pCore);
    // 8-rib segmented pump forend echoing the silhouette reference
    for (let i = 0; i < 8; i++) {
      const rib = cyl(0.029, 0.029, 0.012, i % 2 === 0 ? wood : dark, 12); rib.position.z = -0.07 + i * 0.02;
      pump.add(rib);
    }
    const mag = boxMesh(0.03, 0.04, 0.12, dark); mag.position.set(0, -0.024, -0.08); mag.name = 'mag';
    const stock = boxMesh(0.044, 0.078, 0.24, wood); stock.position.set(0, -0.02, 0.25); stock.rotation.x = -0.14;
    const pad = boxMesh(0.046, 0.084, 0.02, poly); pad.position.set(0, -0.036, 0.382);
    const port = boxMesh(0.008, 0.022, 0.072, steel); port.position.set(0.03, 0.02, -0.01);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 8), accent); bead.position.set(0, 0.048, -0.49);
    g.add(rec, barrel, tube, clamp, shield, bolt, pump, mag, stock, pad, port, bead);
    addGrip(0.12, -0.068, 0.32, 0.036);
  } else if (id === 'nord6') {
    // NORD-6: Precision 7.62 NATO DMR — long fluted barrel, multi-baffle brake, free-float vented handguard, magnified scope, folded bipod, cheek riser stock
    const rec = boxMesh(0.056, 0.066, 0.3, olive); rec.position.set(0, 0.01, 0.01);
    const guard = boxMesh(0.05, 0.054, 0.28, olive); guard.position.set(0, 0.014, -0.27);
    // Vent slots on handguard
    for (let i = 0; i < 5; i++) {
      const vent = boxMesh(0.054, 0.01, 0.028, steel); vent.position.set(0, 0.018, -0.16 - i * 0.05);
      g.add(vent);
    }
    const barrel = cyl(0.013, 0.015, 0.42, steel, 14); barrel.position.set(0, 0.022, -0.54);
    const brake = boxMesh(0.028, 0.026, 0.065, dark); brake.position.set(0, 0.022, -0.76);
    const bolt = boxMesh(0.012, 0.018, 0.08, steel); bolt.position.set(0.031, 0.024, -0.02); bolt.name = 'bolt';
    const mag = boxMesh(0.034, 0.115, 0.072, tan); mag.position.set(0, -0.078, -0.04); mag.name = 'mag';
    // Folded bipod legs under forend
    const biBase = boxMesh(0.036, 0.018, 0.028, dark); biBase.position.set(0, -0.022, -0.36);
    const biL = cyl(0.006, 0.006, 0.18, steel, 8); biL.position.set(-0.026, -0.028, -0.27);
    const biR = cyl(0.006, 0.006, 0.18, steel, 8); biR.position.set(0.026, -0.028, -0.27);
    // Precision stock with cheek riser
    const stock = boxMesh(0.044, 0.074, 0.25, olive); stock.position.set(0, -0.008, 0.27);
    const riser = boxMesh(0.048, 0.022, 0.12, tan); riser.position.set(0, 0.036, 0.26);
    g.add(rec, guard, barrel, brake, bolt, mag, biBase, biL, biR, stock, riser);
    addPicatinny(g, 0.046, -0.38, 0.14, dark, steel);
    addScopeOptic(g, 0.052, -0.06, dark, steel, spec.reticleColor);
    addGrip(0.11, -0.075, 0.22);
  } else if (id === 'splice3') {
    // SPLICE-3: Sleek 5.56 burst tactical carbine — angled shroud, low-profile reflex optic, burst status bar, angled foregrip, dual-port brake
    const upper = boxMesh(0.056, 0.052, 0.34, navy); upper.position.set(0, 0.018, -0.03);
    const lower = boxMesh(0.048, 0.038, 0.26, poly); lower.position.set(0, -0.018, 0.02);
    const shroud = boxMesh(0.05, 0.048, 0.22, dark); shroud.position.set(0, 0.014, -0.28);
    const barrel = cyl(0.011, 0.012, 0.2, steel, 12); barrel.position.set(0, 0.02, -0.4);
    const brake = boxMesh(0.026, 0.022, 0.044, dark); brake.position.set(0, 0.02, -0.51);
    const bolt = boxMesh(0.012, 0.016, 0.068, steel); bolt.position.set(0.03, 0.024, -0.05); bolt.name = 'bolt';
    const mag = boxMesh(0.03, 0.145, 0.058, tan); mag.position.set(0, -0.095, -0.05); mag.rotation.x = -0.08; mag.name = 'mag';
    const afg = boxMesh(0.028, 0.036, 0.095, tan); afg.position.set(0, -0.028, -0.25); afg.rotation.x = -0.35;
    const stock = boxMesh(0.042, 0.062, 0.2, tan); stock.position.set(0, 0.004, 0.23);
    const bar = boxMesh(0.005, 0.008, 0.12, accent); bar.position.set(0.031, 0.024, 0.04);
    g.add(upper, lower, shroud, barrel, brake, bolt, mag, afg, stock, bar);
    addPicatinny(g, 0.048, -0.35, 0.12, dark, steel);
    addHoloOptic(g, 0.052, -0.04, dark, spec.reticleColor);
    addGrip(0.095, -0.075, 0.24);
  } else if (id === 'braka60') {
    // BRAKA-60: Heavy 7.62 LMG — squared feed-tray receiver, top carry handle, perforated barrel shroud, ammo canister + brass belt feed, bipod
    const rec = boxMesh(0.078, 0.086, 0.36, gunmetal); rec.position.set(0, 0.008, 0.0);
    const tray = boxMesh(0.084, 0.022, 0.18, dark); tray.position.set(0, 0.058, -0.02);
    // Top carry handle
    const chPost1 = boxMesh(0.012, 0.048, 0.016, steel); chPost1.position.set(0, 0.086, -0.14);
    const chPost2 = boxMesh(0.012, 0.048, 0.016, steel); chPost2.position.set(0, 0.086, -0.26);
    const chGrip = cyl(0.012, 0.012, 0.13, poly, 10); chGrip.position.set(0, 0.108, -0.2);
    // Perforated heavy barrel shroud + barrel + flash hider
    const shroud = cyl(0.03, 0.032, 0.3, dark, 14); shroud.position.set(0, 0.018, -0.32);
    const barrel = cyl(0.015, 0.016, 0.44, steel, 12); barrel.position.set(0, 0.018, -0.4);
    const hider = cyl(0.02, 0.017, 0.055, dark, 10); hider.position.set(0, 0.018, -0.63);
    const bolt = boxMesh(0.018, 0.022, 0.095, steel); bolt.position.set(0.044, 0.016, -0.02); bolt.name = 'bolt';
    // Ammo box canister + visible brass belt feed links
    const mag = new THREE.Group(); mag.name = 'mag'; mag.position.set(0, -0.085, -0.05);
    const box = boxMesh(0.11, 0.115, 0.095, olive);
    mag.add(box);
    for (let i = 0; i < 6; i++) {
      const round = cyl(0.0055, 0.0055, 0.042, brass, 8);
      round.position.set(-0.046 - i * 0.002, 0.068 + i * 0.012, -0.01);
      round.rotation.z = 0.25;
      mag.add(round);
    }
    const biL = cyl(0.008, 0.008, 0.22, steel, 8); biL.position.set(-0.04, -0.026, -0.32);
    const biR = cyl(0.008, 0.008, 0.22, steel, 8); biR.position.set(0.04, -0.026, -0.32);
    const stock = boxMesh(0.054, 0.082, 0.22, poly); stock.position.set(0, -0.006, 0.28);
    g.add(rec, tray, chPost1, chPost2, chGrip, shroud, barrel, hider, bolt, mag, biL, biR, stock);
    addTritiumSights(g, 0.078, 0.1, -0.56, dark, spec.reticleColor);
    addGrip(0.13, -0.078, 0.24, 0.038);
  } else {
    // HUSH-22: Suppressed covert pistol — low-profile dark slide, long cylindrical baffled suppressor, raised tritium sights
    const frame = boxMesh(0.032, 0.028, 0.175, tan); frame.position.set(0, 0.004, -0.01);
    const slide = boxMesh(0.034, 0.028, 0.185, gunmetal); slide.position.set(0, 0.03, -0.015); slide.name = 'bolt';
    // Cylindrical baffled suppressor with machined cooling rings
    const supp = cyl(0.016, 0.016, 0.22, dark, 16); supp.position.set(0, 0.03, -0.22);
    for (let i = 0; i < 4; i++) {
      const ring = cyl(0.0172, 0.0172, 0.008, i === 0 ? accent : steel, 16); ring.position.set(0, 0.03, -0.14 - i * 0.045);
      g.add(ring);
    }
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.008, 12), new THREE.MeshBasicMaterial({ color: 0x050608 }));
    bore.rotation.y = Math.PI; bore.position.set(0, 0.03, -0.331);
    const mag = boxMesh(0.022, 0.11, 0.032, dark); mag.position.set(0, -0.07, 0.045); mag.rotation.x = 0.22; mag.name = 'mag';
    g.add(frame, slide, supp, bore, mag);
    addTritiumSights(g, 0.056, 0.06, -0.095, dark, spec.reticleColor);
    addGrip(0.045, -0.064, 0.24, 0.03);
  }

  // Exact muzzle tip anchor
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.022, spec.muzzleZ);
  muzzle.name = 'muzzle';
  g.add(muzzle);

  // Wardrobe charm on the right side
  const charm = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.015, 0),
    new THREE.MeshStandardMaterial({ color: skin?.charm || 0x3ee0ff, emissive: skin?.charm || 0x3ee0ff, emissiveIntensity: 0.55 }),
  );
  charm.position.set(0.046, -0.036, 0.08);
  charm.name = 'charm';
  g.add(charm);

  g.userData.spec = spec;
  return presentHeld(g);
}

/**
 * Compact, recognizable world-space 3D weapon held by enemies ('smg' | 'rifle' | 'lmg' | 'pistol').
 * Includes a named 'muzzle' Object3D at the barrel tip so enemy flashes/bullets fire from the barrel.
 */
export function makeWorldGun(kind = 'rifle') {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0x1d2228, metalness: 0.65, roughness: 0.36 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0e1014, metalness: 0.55, roughness: 0.4 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x6c747e, metalness: 0.85, roughness: 0.25 });
  const isLmg = kind === 'lmg';
  const isSmg = kind === 'smg';

  const recLen = isLmg ? 0.34 : isSmg ? 0.2 : 0.28;
  const barLen = isLmg ? 0.34 : isSmg ? 0.14 : 0.26;
  const rec = boxMesh(isLmg ? 0.068 : 0.044, isLmg ? 0.075 : 0.056, recLen, body);
  const barrel = cyl(isLmg ? 0.016 : 0.011, isLmg ? 0.016 : 0.011, barLen, steel, 8);
  barrel.position.set(0, 0.012, -(recLen * 0.5 + barLen * 0.45));
  const grip = boxMesh(0.03, 0.095, 0.038, dark);
  grip.position.set(0, -0.06, recLen * 0.32); grip.rotation.x = 0.22;
  const mag = boxMesh(isLmg ? 0.095 : 0.028, isLmg ? 0.09 : 0.13, isLmg ? 0.08 : 0.048, dark);
  mag.position.set(0, isLmg ? -0.07 : -0.085, -0.02);
  if (!isLmg) mag.rotation.x = -0.18;
  g.add(rec, barrel, grip, mag);

  if (!isSmg) {
    const stock = boxMesh(0.036, 0.058, 0.18, dark);
    stock.position.set(0, -0.008, recLen * 0.5 + 0.08);
    g.add(stock);
  }
  if (isLmg) {
    const shroud = cyl(0.026, 0.026, 0.24, dark, 10);
    shroud.position.set(0, 0.012, -(recLen * 0.5 + 0.12));
    const handle = boxMesh(0.014, 0.04, 0.1, steel);
    handle.position.set(0, 0.06, -0.16);
    g.add(shroud, handle);
  }

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.012, -(recLen * 0.5 + barLen));
  muzzle.name = 'muzzle';
  g.add(muzzle);
  return g;
}

export function applyViewSkin(root, skin) {
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (o.name === 'tattoo') {
      o.material.color.set(skin.tattoo);
      o.material.emissive.set(skin.tattoo);
      o.material.emissiveIntensity = 0.4 + skin.glow;
    }
    if (o.name === 'accent') {
      o.material.color.set(skin.jacketAccent);
      o.material.emissive.set(skin.jacketAccent);
    }
    if (o.name === 'charm') {
      o.material.color.set(skin.charm);
      o.material.emissive.set(skin.charm);
    }
  });
  root.userData.arms?.setSkin(skin);
}
