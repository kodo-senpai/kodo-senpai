import * as THREE from 'three';

export function buildCar(scene) {
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
/* ---------- materials ---------- */
const paint = new THREE.MeshPhysicalMaterial({ color: '#b60d2b', metalness: 0.72, roughness: 0.19, clearcoat: 1.0, clearcoatRoughness: 0.045, envMapIntensity: 2.3 });
const carbon = new THREE.MeshPhysicalMaterial({ color: '#0a0b10', metalness: 0.6, roughness: 0.33, clearcoat: 0.8, clearcoatRoughness: 0.18, envMapIntensity: 1.3 });
const glassMat = new THREE.MeshPhysicalMaterial({ color: '#05070d', metalness: 0.25, roughness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 2.2 });
const chrome = new THREE.MeshStandardMaterial({ color: '#c7ccd8', metalness: 1.0, roughness: 0.2, envMapIntensity: 1.7 });
const rubber = new THREE.MeshStandardMaterial({ color: '#0a0a0d', roughness: 0.9, metalness: 0.0 });
const emis = (hex, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false, fog: false });

/* ---------- hypercar ---------- */
const car = new THREE.Group();
const chassis = new THREE.Group();
car.add(chassis);
scene.add(car);

function extrudeProfile(pts, depth, bevelT, bevelS, mat, segs = 5) {
  const shape = new THREE.Shape();
  pts.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevelT, bevelSize: bevelS, bevelSegments: segs, curveSegments: 18, steps: 1 });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  chassis.add(m);
  return m;
}

// main body shell
extrudeProfile([
  [-2.14, 0.30], [-2.20, 0.60], [-2.10, 0.80],
  [-1.02, 0.86], [0.30, 0.84],
  [1.10, 0.72], [1.76, 0.60], [2.18, 0.48], [2.30, 0.30], [2.22, 0.17],
  [1.72, 0.13], [-1.82, 0.13], [-2.10, 0.17]
], 1.56, 0.2, 0.07, paint, 6);

// greenhouse (glass canopy + roof)
const cabin = extrudeProfile([
  [-1.34, 0.79], [-0.72, 1.11], [0.02, 1.15], [0.84, 0.80]
], 1.14, 0.14, 0.045, glassMat, 5);
// roof spine
const roof = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.05, 0.98), carbon);
roof.position.set(-0.34, 1.135, 0); roof.rotation.z = -0.02; chassis.add(roof);
// A-pillar / windscreen frame accent
const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 1.36), carbon);
aPillar.position.set(0.62, 0.97, 0); aPillar.rotation.z = -0.72; chassis.add(aPillar);

// fenders
function ellipsoid(rx, ry, rz, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 22), mat);
  m.scale.set(rx, ry, rz); m.position.set(x, y, z); chassis.add(m); return m;
}
for (const s of [-1, 1]) {
  ellipsoid(0.62, 0.30, 0.22, 1.46, 0.62, s * 0.80, paint);   // front arches
  ellipsoid(0.74, 0.34, 0.24, -1.34, 0.66, s * 0.78, paint);  // rear haunches
}

// front splitter + canards
const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 1.86), carbon);
splitter.position.set(2.08, 0.135, 0); chassis.add(splitter);

// side skirts + glowing accent line
for (const s of [-1, 1]) {
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.07, 0.09), carbon);
  skirt.position.set(-0.1, 0.135, s * 0.955); chassis.add(skirt);
  const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.022, 0.02), emis('#ff2d6f', 1.5));
  glowStrip.position.set(-0.1, 0.185, s * 0.985); chassis.add(glowStrip);
  // side intake
  const intake = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.24, 0.06), carbon);
  intake.position.set(-0.72, 0.52, s * 0.965); intake.rotation.y = s * 0.06; chassis.add(intake);
  // mirror
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.10), carbon);
  mirror.position.set(0.52, 0.88, s * 1.02); chassis.add(mirror);
  const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.14), carbon);
  stalk.position.set(0.54, 0.845, s * 0.95); chassis.add(stalk);
  // hood vents
  const vent = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.16), carbon);
  vent.position.set(1.36, 0.70, s * 0.34); vent.rotation.z = -0.16; chassis.add(vent);
}

// rear diffuser + fins
const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.17, 1.52), carbon);
diffuser.position.set(-2.08, 0.2, 0); chassis.add(diffuser);
for (const z of [-0.5, -0.17, 0.17, 0.5]) {
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.03), carbon);
  fin.position.set(-2.14, 0.17, z); chassis.add(fin);
}

// rear wing
for (const s of [-1, 1]) {
  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.30, 0.045), carbon);
  strut.position.set(-1.98, 0.97, s * 0.52); strut.rotation.z = 0.18; chassis.add(strut);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.03), carbon);
  plate.position.set(-2.04, 1.16, s * 0.89); chassis.add(plate);
}
const wing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 1.74), carbon);
wing.position.set(-2.02, 1.13, 0); wing.rotation.z = 0.1; chassis.add(wing);

// tail light bar + head lights
const tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.075, 1.46), emis('#ff1738', 3.4));
tail.position.set(-2.245, 0.73, 0); chassis.add(tail);
for (const s of [-1, 1]) {
  const tailV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), emis('#ff1738', 2.6));
  tailV.position.set(-2.22, 0.63, s * 0.74); chassis.add(tailV);
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.44), emis('#dff0ff', 4.2));
  hl.position.set(2.2, 0.545, s * 0.6); hl.rotation.y = s * -0.14; chassis.add(hl);
  const drl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.5), emis('#9fd8ff', 2.2));
  drl.position.set(2.24, 0.42, s * 0.62); drl.rotation.y = s * -0.16; chassis.add(drl);
  // exhausts
  const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.22, 20, 1, true), carbon);
  ex.rotation.z = Math.PI / 2; ex.position.set(-2.2, 0.36, s * 0.24); chassis.add(ex);
}

// tail glow sprite
const glowTex = canvasTex(256, 256, (g, w, h) => {
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  grd.addColorStop(0, 'rgba(255,60,90,0.95)'); grd.addColorStop(0.35, 'rgba(255,30,70,0.4)'); grd.addColorStop(1, 'rgba(255,0,60,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
});
const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
tailGlow.scale.set(2.6, 1.1, 1); tailGlow.position.set(-2.32, 0.73, 0); chassis.add(tailGlow);

// headlight beams (fake volumetrics)
const beamTex = canvasTex(64, 256, (g, w, h) => {
  const grd = g.createLinearGradient(0, h, 0, 0);
  grd.addColorStop(0, 'rgba(200,235,255,0.55)'); grd.addColorStop(0.5, 'rgba(160,210,255,0.16)'); grd.addColorStop(1, 'rgba(140,200,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
});
for (const s of [-1, 1]) {
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 5.5, 28, 1, true),
    new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: 0.03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })
  );
  beam.rotation.z = -Math.PI / 2 + 0.02;
  beam.position.set(4.6, 0.52, s * 0.66);
  addCarBeam(beam);
}
function addCarBeam(beam) { chassis.add(beam); }

// headlight glow sprites
const hlGlowTex = canvasTex(128, 128, (g, w, h) => {
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  grd.addColorStop(0, 'rgba(235,245,255,0.95)'); grd.addColorStop(0.3, 'rgba(160,210,255,0.45)'); grd.addColorStop(1, 'rgba(120,180,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
});
for (const s of [-1, 1]) {
  const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: hlGlowTex, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  gl.scale.set(1.1, 0.75, 1); gl.position.set(2.28, 0.54, s * 0.6); chassis.add(gl);
}
// real spotlights from headlights
const spots = [];
for (const s of [-1, 1]) {
  const sp = new THREE.SpotLight('#cfe6ff', 22, 20, 0.42, 0.85, 1.6);
  sp.position.set(2.25, 0.55, s * 0.6);
  sp.target.position.set(9, 0.0, s * 1.2);
  chassis.add(sp); chassis.add(sp.target);
  spots.push(sp);
}

// underglow + tail light
const underGlow = new THREE.PointLight('#ff2d6f', 3, 6, 2); underGlow.position.set(0, 0.16, 0); chassis.add(underGlow);
const tailLight = new THREE.PointLight('#ff2040', 7, 8, 2); tailLight.position.set(-2.5, 0.7, 0); chassis.add(tailLight);

// exhaust flames
const flames = [];
for (const s of [-1, 1]) {
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.42, 16, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color('#66aaff').multiplyScalar(4), transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  fl.rotation.z = Math.PI / 2; fl.position.set(-2.62, 0.36, s * 0.24);
  chassis.add(fl); flames.push(fl);
}

/* ---------- wheels ---------- */
const tireProfile = [
  [0.235, -0.165], [0.345, -0.16], [0.363, -0.11], [0.363, 0.11], [0.345, 0.16], [0.235, 0.165]
].map(([x, y]) => new THREE.Vector2(x, y));
const tireGeo = new THREE.LatheGeometry(tireProfile, 44);
tireGeo.rotateX(Math.PI / 2);

function makeWheel(side, front) {
  const steer = new THREE.Group();
  const spin = new THREE.Group();
  steer.add(spin);
  // tire
  const tire = new THREE.Mesh(tireGeo, rubber);
  spin.add(tire);
  // rim face + barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.31, 32, 1, true), chrome);
  barrel.rotation.x = Math.PI / 2; spin.add(barrel);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.02, 32), new THREE.MeshStandardMaterial({ color: '#1c1f27', metalness: 0.95, roughness: 0.3, envMapIntensity: 1.8 }));
  face.rotation.x = Math.PI / 2; face.position.z = side * 0.13; spin.add(face);
  // spokes
  for (let k = 0; k < 7; k++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.45, 0.045), chrome);
    sp.rotation.z = (k / 7) * Math.PI;
    sp.position.z = side * 0.152;
    spin.add(sp);
  }
  // centre cap + accent ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.012, 8, 36), emis('#ffb066', 2.4));
  ring.position.z = side * 0.145; spin.add(ring);
  // brake disc + glowing caliper
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.025, 30), new THREE.MeshStandardMaterial({ color: '#2a2c33', metalness: 0.9, roughness: 0.35 }));
  disc.rotation.x = Math.PI / 2; spin.add(disc);
  const cal = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.15, 0.06), emis('#ff5a1f', 3.2));
  cal.position.set(front ? 0.0 : 0.0, 0.13, side * 0.09); steer.add(cal);
  return { steer, spin };
}
const wheels = [];
const WB_F = 1.48, WB_R = -1.36, TRACK = 0.83;
for (const [x, front] of [[WB_F, true], [WB_R, false]]) {
  for (const side of [-1, 1]) {
    const w = makeWheel(side, front);
    w.steer.position.set(x, front ? 0.35 : 0.37, side * TRACK);
    chassis.add(w.steer);
    wheels.push({ ...w, front, side });
  }
}

/* ---------- blob shadow ---------- */
const blobTex = canvasTex(256, 128, (g, w, h) => {
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  grd.addColorStop(0, 'rgba(0,0,0,0.92)'); grd.addColorStop(0.5, 'rgba(0,0,0,0.6)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
});
const blob = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.4), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
blob.rotation.x = -Math.PI / 2; blob.position.y = 0.02; car.add(blob);


  return { car, chassis, wheels, flames, tailLight, underGlow, blob };
}
