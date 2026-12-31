import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createTimeline } from 'animejs';
import { buildCar } from './car.js';

const W = 1040, H = 500;
const LOOP = 6000;
const TAU = Math.PI * 2;

await Promise.all([
  document.fonts.load('400 100px Anton'),
  document.fonts.load('800 40px Orbitron'),
  document.fonts.load('700 40px SpaceGrotesk')
]);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#04060c', 0.012);

const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 120);

/* ---------- helpers ---------- */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const rnd = (seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; })(42);

/* ---------- environment (neon studio for reflections) ---------- */
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.background = new THREE.Color('#05060d');
function envPanel(hex, k, w, h, pos, rot) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide }));
  m.material.color.multiplyScalar(k);
  m.position.set(...pos); m.rotation.set(...rot);
  envScene.add(m);
}
envPanel('#ff2d6f', 5, 16, 3.0, [-9, 3.5, 0], [0, Math.PI / 2, 0]);
envPanel('#25d3ff', 4.5, 14, 2.6, [9.5, 4.0, -1], [0, -Math.PI / 2, 0]);
envPanel('#ffb066', 4, 12, 2.2, [0, 6.5, -10], [0, 0, 0]);
envPanel('#ffffff', 9, 14, 1.6, [0, 10, 0], [Math.PI / 2, 0, 0]);
envPanel('#7c3aed', 3.5, 12, 2.4, [0, 2.5, 11], [0, Math.PI, 0]);
envPanel('#fb7185', 3, 6, 1.2, [-5, 0.7, 6], [0, 0, 0]);
envPanel('#ffffff', 6, 8, 4, [-3, 11, 4], [Math.PI / 2.3, 0, 0.5]);
envPanel('#ff5c8a', 6, 5, 2.2, [3.5, 4.5, 7], [0, 0.5, 0]);
scene.environment = pmrem.fromScene(envScene, 0.035).texture;

/* ---------- far city backdrop ---------- */
const cityTex = canvasTex(2048, 768, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#04060d'); sky.addColorStop(0.55, '#0a0d1f'); sky.addColorStop(1, '#1a0b1c');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const bw = 40 + rnd() * 110, bh = 80 + rnd() * 300, x = rnd() * w;
    g.fillStyle = 'rgba(6,8,16,0.85)';
    g.fillRect(x, h - bh, bw, bh);
    for (let k = 0; k < 14; k++) {
      if (rnd() > 0.55) {
        g.fillStyle = rnd() > 0.5 ? 'rgba(255,214,170,0.35)' : 'rgba(140,200,255,0.3)';
        g.fillRect(x + 6 + rnd() * (bw - 14), h - bh + 8 + rnd() * (bh - 20), 5, 7);
      }
    }
  }
  const cols = ['#fb7185', '#ff2d6f', '#fbbf24', '#5eead4', '#93c5fd', '#f9a8d4', '#fde68a', '#a78bfa', '#25d3ff'];
  for (let i = 0; i < 90; i++) {
    const cx = rnd() * w, cy = h * 0.42 + rnd() * h * 0.5;
    const rad = 8 + rnd() * 34;
    const col = cols[(rnd() * cols.length) | 0];
    const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
    grd.addColorStop(0, col); grd.addColorStop(0.45, col + 'aa'); grd.addColorStop(1, col + '00');
    g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, rad, 0, TAU); g.fill();
  }
  for (let i = 0; i < 10; i++) {
    const x = rnd() * w, y = 90 + rnd() * 330, ww = 20 + rnd() * 110, hh = 8 + rnd() * 16;
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,60,120,0.75)' : 'rgba(80,220,255,0.7)';
    g.shadowColor = g.fillStyle; g.shadowBlur = 26;
    g.fillRect(x, y, ww, hh);
    g.shadowBlur = 0;
  }
});
const city = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), new THREE.MeshBasicMaterial({ map: cityTex, fog: false, toneMapped: false, color: new THREE.Color(0.3, 0.3, 0.38) }));
city.position.set(0, 8.5, -24);
scene.add(city);

/* ---------- wet ground ---------- */
const RC = new THREE.Vector3(0, 0, -3.1);
const RR = 4.2;

const reflector = new Reflector(new THREE.PlaneGeometry(140, 140), {
  clipBias: 0.003, textureWidth: 1024, textureHeight: 512, color: 0x565c72
});
reflector.rotation.x = -Math.PI / 2;
reflector.position.y = 0;
scene.add(reflector);

const asphaltTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = 'rgba(6,7,12,0.86)'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 90;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(8,10,18,0.28)'); grd.addColorStop(1, 'rgba(8,10,18,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(120,130,160,0.07)' : 'rgba(0,0,0,0.12)';
    g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
  }
});
asphaltTex.wrapS = asphaltTex.wrapT = THREE.RepeatWrapping;
asphaltTex.repeat.set(7, 7);
const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshBasicMaterial({ map: asphaltTex, transparent: true, opacity: 0.94, depthWrite: false }));
asphalt.rotation.x = -Math.PI / 2;
asphalt.position.y = 0.004;
scene.add(asphalt);

/* skid marks + rubber haze on the drift circle */
const skidTex = canvasTex(1024, 1024, (g, w, h) => {
  const cx = w / 2, cy = h / 2, s = w / 19;
  const rIn = (RR - 1.35) * s, rOut = (RR + 1.35) * s;
  const haze = g.createRadialGradient(cx, cy, rIn * 0.7, cx, cy, rOut * 1.15);
  haze.addColorStop(0, 'rgba(0,0,0,0)'); haze.addColorStop(0.55, 'rgba(22,18,26,0.32)'); haze.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = haze; g.fillRect(0, 0, w, h);
  for (const rr of [RR - 0.86, RR + 0.86]) {
    for (let k = 0; k < 4; k++) {
      g.strokeStyle = `rgba(2,2,4,${0.5 - k * 0.09})`;
      g.lineWidth = 15;
      g.beginPath(); g.arc(cx, cy, rr * s, 0, TAU); g.stroke();
    }
  }
  for (let i = 0; i < 260; i++) {
    const a = rnd() * TAU, rr = (RR - 1.3 + rnd() * 2.6) * s;
    g.strokeStyle = `rgba(4,4,6,${0.05 + rnd() * 0.12})`;
    g.lineWidth = 3 + rnd() * 8;
    g.beginPath(); g.arc(cx, cy, rr, a, a + 0.03 + rnd() * 0.08); g.stroke();
  }
});
const skid = new THREE.Mesh(new THREE.PlaneGeometry(19, 19), new THREE.MeshBasicMaterial({ map: skidTex, transparent: true, opacity: 0.9, depthWrite: false }));
skid.rotation.x = -Math.PI / 2;
skid.position.set(RC.x, 0.008, RC.z);
scene.add(skid);

/* ---------- distant neon props ---------- */
const neonMat = (hex, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false, fog: false });
const neon1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.6, 0.12), neonMat('#ff2d6f', 5)); neon1.position.set(-8.2, 2.4, -9.5); scene.add(neon1);
const neon2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), neonMat('#25d3ff', 5)); neon2.position.set(8.6, 2.0, -10.5); scene.add(neon2);
const neon3 = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.07, 12, 48), neonMat('#fb7185', 4)); neon3.position.set(6.4, 4.6, -13); scene.add(neon3);
const neon4 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.12), neonMat('#fbbf24', 3.4)); neon4.position.set(-6.4, 5.2, -13.5); neon4.rotation.z = 0.35; scene.add(neon4);

/* ---------- lights ---------- */
scene.add(new THREE.HemisphereLight('#3a4a78', '#08080e', 0.4));
const key = new THREE.DirectionalLight('#ffe2d2', 2.3); key.position.set(-4, 9, 8); scene.add(key);
const rim = new THREE.DirectionalLight('#ff5c8a', 2.0); rim.position.set(6, 4, -8); scene.add(rim);

/* ---------- the hypercar (car.js) ---------- */
const { car, chassis, wheels, flames, tailLight, underGlow, blob } = buildCar(scene);

/* ---------- smoke ---------- */
const smokeTexA = canvasTex(128, 128, (g, w, h) => {
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  grd.addColorStop(0, 'rgba(255,255,255,0.85)'); grd.addColorStop(0.45, 'rgba(255,255,255,0.42)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) {
    const x = 24 + rnd() * 80, y = 24 + rnd() * 80, r = 10 + rnd() * 24;
    const gg = g.createRadialGradient(x, y, 0, x, y, r);
    gg.addColorStop(0, 'rgba(255,255,255,0.22)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
});
const smokeTexB = canvasTex(128, 128, (g, w, h) => {
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  grd.addColorStop(0, 'rgba(255,235,245,0.8)'); grd.addColorStop(0.5, 'rgba(255,225,240,0.3)'); grd.addColorStop(1, 'rgba(255,220,235,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
});
const PUFFS = 96;
const puffs = [];
const pseeds = [];
for (let i = 0; i < PUFFS; i++) {
  const mat = new THREE.SpriteMaterial({
    map: i % 2 ? smokeTexA : smokeTexB,
    color: '#e9e4f2', transparent: true, opacity: 0, depthWrite: false
  });
  const s = new THREE.Sprite(mat);
  scene.add(s);
  puffs.push(s);
  pseeds.push({
    phase: (i * 0.6180339 + rnd() * 0.05) % 1,
    side: i % 2 ? 1 : -1,
    rho: (rnd() - 0.5) * 0.5,
    up: 0.7 + rnd() * 0.9,
    out: 1.4 + rnd() * 1.8,
    grow: 2.2 + rnd() * 2.4,
    swirl: (rnd() - 0.5) * 1.3,
    rot: rnd() * TAU,
    spin: (rnd() - 0.5) * 1.2,
    tint: rnd()
  });
}

/* ---------- embers ---------- */
const emberGeo = new THREE.BufferGeometry();
const EMBERS = 70;
const emberPos = new Float32Array(EMBERS * 3);
const emberSeed = [];
for (let i = 0; i < EMBERS; i++) {
  emberSeed.push({ a: rnd() * TAU, r: RR + (rnd() - 0.5) * 11, y0: rnd() * 3.5, sp: 0.6 + rnd() * 1.4, ph: rnd() });
}
emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: '#ffb48a', size: 0.06, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
scene.add(embers);

/* ---------- name text ---------- */
function drawName() {
  const cw = 2048, ch = 512;
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const g = c.getContext('2d');
  const name = 'PRIYANSHU';
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  let size = 400;
  g.font = `400 ${size}px Anton`;
  let mw = g.measureText(name).width;
  size *= (cw - 120) / mw;
  g.font = `400 ${size}px Anton`;
  const baseY = 380;

  const grd = g.createLinearGradient(0, baseY - size * 0.78, 0, baseY);
  grd.addColorStop(0, '#f8f0f4'); grd.addColorStop(0.38, '#ffe2ea'); grd.addColorStop(0.72, '#ff9db6'); grd.addColorStop(1, '#fb4d7e');
  g.fillStyle = grd;
  g.fillText(name, cw / 2, baseY);

  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2;
  g.strokeText(name, cw / 2, baseY);

  g.font = '800 50px Orbitron';
  g.fillStyle = 'rgba(255,225,232,0.92)';
  const sub = 'K O D O - S E N P A I';
  g.fillText(sub, cw / 2, 478);
  const sw = g.measureText(sub).width;
  g.fillStyle = 'rgba(255,105,145,0.9)';
  g.fillRect(cw / 2 - sw / 2 - 190, 462, 150, 4);
  g.fillRect(cw / 2 + sw / 2 + 40, 462, 150, 4);

  return c;
}
const nameCanvas = drawName();
const nameTex = new THREE.CanvasTexture(nameCanvas);
nameTex.colorSpace = THREE.SRGBColorSpace;
nameTex.anisotropy = 8;
const nameMat = new THREE.MeshBasicMaterial({ map: nameTex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.97, color: new THREE.Color(1.0, 0.98, 0.99) });
const namePlane = new THREE.Mesh(new THREE.PlaneGeometry(6.7, 1.675), nameMat);
namePlane.position.set(0, 2.48, 5.8);
namePlane.renderOrder = 20;
scene.add(namePlane);

const nameMatGlow = new THREE.MeshBasicMaterial({ map: nameTex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.0, blending: THREE.AdditiveBlending });
const nameGlow = new THREE.Mesh(new THREE.PlaneGeometry(6.7, 1.675), nameMatGlow);
nameGlow.position.set(0, 2.48, 5.78);
nameGlow.scale.set(1.015, 1.03, 1);
nameGlow.renderOrder = 19;
scene.add(nameGlow);
const _reflRender = reflector.onBeforeRender.bind(reflector);
reflector.onBeforeRender = (...a) => {
  namePlane.visible = false; nameGlow.visible = false;
  _reflRender(...a);
  namePlane.visible = true; nameGlow.visible = true;
};

/* floating light chips */
const chipTex = canvasTex(64, 64, (g, w, h) => {
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.3, 'rgba(255,180,205,0.5)'); grd.addColorStop(1, 'rgba(255,120,160,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
});
const chips = [];
for (let i = 0; i < 26; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: chipTex, color: i % 3 ? '#ffb3c6' : '#9fdcff', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  const sc = 0.07 + rnd() * 0.16;
  sp.scale.set(sc, sc, 1);
  scene.add(sp);
  chips.push({ sp, x: (rnd() - 0.5) * 13, y: 0.6 + rnd() * 4.2, z: 0.5 + rnd() * 5.6, ph: rnd(), sp2: 0.5 + rnd() * 1.2, amp: 0.2 + rnd() * 0.5 });
}

/* ---------- post ---------- */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.26, 0.42, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------- timeline (anime.js) ---------- */
const state = { camSway: -1, drift: 0, glow: 0, flame: 0, spin: 0, namePulse: 0, roll: 0 };
const tl = createTimeline({ autoplay: false, defaults: { ease: 'inOutSine' } });
tl.add(state, { camSway: 1, duration: LOOP / 2 }, 0);
tl.add(state, { camSway: -1, duration: LOOP / 2 }, LOOP / 2);
tl.add(state, { drift: 1, duration: LOOP / 4 }, 0);
tl.add(state, { drift: 0, duration: LOOP / 4 }, LOOP / 4);
tl.add(state, { drift: 1, duration: LOOP / 4 }, LOOP / 2);
tl.add(state, { drift: 0, duration: LOOP / 4 }, LOOP * 0.75);
tl.add(state, { namePulse: 1, duration: LOOP / 2 }, 0);
tl.add(state, { namePulse: 0, duration: LOOP / 2 }, LOOP / 2);
tl.add(state, { spin: 1, duration: LOOP, ease: 'linear' }, 0);
for (let k = 0; k < 8; k++) {
  tl.add(state, { flame: 1, duration: 110 }, k * 750 + 90);
  tl.add(state, { flame: 0, duration: 260 }, k * 750 + 200);
}

/* ---------- render ---------- */
const camBase = new THREE.Vector3(0, 2.58, 12.5);
const camLook = new THREE.Vector3(0, 1.92, -1.6);
const tintCol = new THREE.Color('#ff5c86');

window.LOOP = LOOP;
window.renderAt = function (t) {
  tl.seek(t);
  const u = t / LOOP;
  const theta = TAU * u;

  const sway = state.camSway;
  camera.position.set(
    camBase.x + sway * 0.55 + Math.sin(theta * 2) * 0.1,
    camBase.y + Math.sin(theta * 2 + 0.6) * 0.14,
    camBase.z + Math.cos(theta) * 0.55
  );
  camera.lookAt(camLook.x - sway * 0.33, camLook.y, camLook.z);
  camera.rotation.z = Math.sin(theta) * 0.008;

  // ---- car drift on circle ----
  const beta = 0.58 + state.drift * 0.10 - 0.05;
  const rCar = RR + 0.18;
  const px = RC.x + Math.cos(theta) * rCar;
  const pz = RC.z + Math.sin(theta) * rCar;
  car.position.set(px, 0, pz);
  car.rotation.y = Math.atan2(-Math.cos(theta), -Math.sin(theta)) - beta;
  chassis.rotation.x = -(0.055 + 0.012 * Math.sin(theta * 2));
  chassis.rotation.z = 0.018 + 0.008 * Math.sin(theta * 2 + 1.2);
  chassis.position.y = -0.008;

  const spinR = state.spin * TAU * 46;
  const spinF = state.spin * TAU * 11;
  for (const w of wheels) {
    w.spin.rotation.z = w.front ? spinF : spinR;
    if (w.front) w.steer.rotation.y = 0.42 + Math.sin(theta * 2) * 0.06;
  }

  for (const f of flames) {
    const k = state.flame;
    f.material.opacity = k * 0.55;
    f.scale.set(0.5 + k * 0.35, 0.45 + k * 0.55, 0.5 + k * 0.35);
  }
  tailLight.intensity = 6 + state.flame * 4 + Math.sin(theta * 3) * 1.0;
  underGlow.intensity = 2.8 + Math.sin(theta * 2) * 0.6;

  // ---- smoke puffs ----
  for (let i = 0; i < PUFFS; i++) {
    const s = puffs[i], d = pseeds[i];
    const age = (u + d.phase) % 1;
    const a = theta - age * TAU * 0.42;
    const rho = RR + 0.18 + d.side * 0.86 + d.rho + age * d.out;
    const sx = RC.x + Math.cos(a) * rho;
    const sz = RC.z + Math.sin(a) * rho;
    const sy = 0.12 + Math.pow(age, 1.25) * d.up;
    s.position.set(sx + Math.sin(age * 5 + d.rot) * 0.25 * age, sy, sz + Math.cos(age * 4 + d.rot) * 0.25 * age);
    const sc = 0.5 + age * d.grow * 0.72;
    s.scale.set(sc, sc, 1);
    s.material.opacity = Math.pow(Math.sin(Math.PI * Math.min(1, age * 1.05)), 1.6) * (0.17 - age * 0.08);
    s.material.rotation = d.rot + age * d.spin;
    const near = Math.max(0, 1 - age * 3.2);
    s.material.color.setRGB(0.52 + near * 0.2 + d.tint * 0.06, 0.5 - near * 0.14 + d.tint * 0.05, 0.6 - near * 0.1 + d.tint * 0.06).lerp(tintCol, near * 0.5);
  }

  // ---- embers ----
  const ep = emberGeo.attributes.position.array;
  for (let i = 0; i < EMBERS; i++) {
    const d = emberSeed[i];
    const yy = (d.y0 + u * TAU * d.sp) % 4.2;
    const aa = d.a + u * TAU * 0.2;
    ep[i * 3] = RC.x + Math.cos(aa) * d.r + Math.sin(u * TAU + d.ph * 6) * 0.4;
    ep[i * 3 + 1] = yy;
    ep[i * 3 + 2] = RC.z + Math.sin(aa) * d.r;
  }
  emberGeo.attributes.position.needsUpdate = true;
  embers.material.opacity = 0.55 + Math.sin(theta) * 0.15;

  // ---- name plane ----
  const pulse = state.namePulse;
  namePlane.position.y = 2.48 + Math.sin(theta) * 0.02;
  nameMat.opacity = 0.94 + pulse * 0.05;
  nameMatGlow.opacity = 0.1 + pulse * 0.12;
  nameGlow.scale.set(1.015 + pulse * 0.012, 1.03 + pulse * 0.02, 1);

  // ---- floating chips ----
  for (const c of chips) {
    const sp = c.sp;
    c.sp.position.set(
      c.x + Math.sin(theta + c.ph * TAU) * c.amp,
      c.y + Math.sin(theta * 2 + c.ph * TAU) * 0.25,
      c.z
    );
    sp.material.opacity = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(theta * 2 + c.ph * 9));
  }

  // neon flicker
  neon1.material.color.setRGB(1.0, 0.16, 0.42).multiplyScalar(4.4 + Math.sin(theta * 4) * 0.5);
  neon2.material.color.setRGB(0.14, 0.82, 1.0).multiplyScalar(4.6 + Math.sin(theta * 3 + 1) * 0.4);

  bloom.strength = 0.25 + state.flame * 0.07 + pulse * 0.03;
  composer.render();
  return true;
};

window.renderAt(0);
window.READY = true;
