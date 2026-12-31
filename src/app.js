import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { createWorld as createUtopia } from './world.js';
import { createWorld as createCyber } from './cyber.js';
import { createAudio } from './audio.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const N = 60000;
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene();
const worldKind = new URLSearchParams(location.search).get('world') || 'cyber';
const world = worldKind === 'utopia' ? createUtopia(scene) : createCyber(scene);
const audio = createAudio();
world.onStrike = amp => audio.thunder(amp);
const soundBtn = document.getElementById('sound');
soundBtn?.addEventListener('click', () => {
  const on = audio.toggle();
  soundBtn.classList.toggle('on', on); soundBtn.setAttribute('aria-pressed', on);
  soundBtn.querySelector('span').textContent = on ? 'Sound on' : 'Sound off';
});
renderer.toneMapping = THREE.LinearToneMapping;
renderer.toneMappingExposure = world.exposure ?? 1;
world.lookY ??= 0.5; world.bloom ??= 0.45; world.threshold ??= 0.55;
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 100);
camera.position.z = 9;
camera.far = 2000; camera.updateProjectionMatrix();

/* ---------- shape generators: each returns Float32Array(N*3) ---------- */
const rnd = (s = 1) => (Math.random() - 0.5) * s;

function lorenz() {
  const a = new Float32Array(N * 3);
  let x = 0.1, y = 0, z = 0;
  const s = 10, r = 28, b = 8 / 3, dt = 0.0045;
  for (let i = 0; i < N + 2000; i++) {
    const dx = s * (y - x), dy = x * (r - z) - y, dz = x * y - b * z;
    x += dx * dt; y += dy * dt; z += dz * dt;
    if (i >= 2000) {
      const j = (i - 2000) * 3, k = 0.2;
      a[j] = x * k + rnd(0.05); a[j + 1] = (z - 25) * k + rnd(0.05); a[j + 2] = y * k + rnd(0.05);
    }
  }
  return a;
}
function sphere() {
  const a = new Float32Array(N * 3), g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = g * i;
    const R = 3.4 + rnd(0.08);
    a.set([Math.cos(t) * r * R, y * R, Math.sin(t) * r * R], i * 3);
  }
  return a;
}
function knot() {
  const a = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2 * 2, p = 2, q = 3;
    const r = Math.cos(q * t / 2 * 1) + 2.2;
    const R = (2 + Math.cos(3 * t)) * 1.05;
    a.set([R * Math.cos(2 * t) + rnd(0.12), R * Math.sin(2 * t) + rnd(0.12), -Math.sin(3 * t) * 1.6 + rnd(0.12)], i * 3);
    void p; void r;
  }
  return a;
}
function network() {
  const layers = [4, 7, 7, 4], a = new Float32Array(N * 3), nodes = [];
  layers.forEach((n, l) => { for (let i = 0; i < n; i++) nodes.push({ l, p: [(l / (layers.length - 1) - 0.5) * 10.5, (i - (n - 1) / 2) * 1.15, (Math.random() - 0.5) * 2.6] }); });
  const by = layers.map((_, l) => nodes.filter(n => n.l === l));
  for (let i = 0; i < N; i++) {
    if (i < N * 0.3) {                                  // neurons: soft glowing blobs
      const n = nodes[(Math.random() * nodes.length) | 0], r = 0.22 * Math.cbrt(Math.random());
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      a.set([n.p[0] + r * Math.sin(ph) * Math.cos(th), n.p[1] + r * Math.sin(ph) * Math.sin(th), n.p[2] + r * Math.cos(ph)], i * 3);
    } else {                                            // synapses: points along random connections
      const l = (Math.random() * (layers.length - 1)) | 0, u = by[l][(Math.random() * by[l].length) | 0], v = by[l + 1][(Math.random() * by[l + 1].length) | 0], t = Math.random();
      a.set([u.p[0] + (v.p[0] - u.p[0]) * t + rnd(0.03), u.p[1] + (v.p[1] - u.p[1]) * t + rnd(0.03), u.p[2] + (v.p[2] - u.p[2]) * t + rnd(0.03)], i * 3);
    }
  }
  return a;
}
function loss() {                                       // a bumpy loss landscape with a global bowl
  const a = new Float32Array(N * 3), cols = 250, rows = Math.ceil(N / cols);
  for (let i = 0; i < N; i++) {
    const cx = i % cols, ry = Math.floor(i / cols);
    const x = (cx / cols - 0.5) * 12, z = (ry / rows - 0.5) * 12;
    a.set([x, 0.5 * Math.sin(1.3 * x) * Math.cos(1.1 * z) + 0.07 * (x * x + z * z) - 2, z], i * 3);
  }
  return a;
}
const SHAPES = [
  { name: 'Lorenz attractor', eq: 'dx/dt = σ(y − x)', data: lorenz() },
  { name: 'Sphere · the observed', eq: 'x² + y² + z² = r²', data: sphere() },
  { name: 'Neural network · layers', eq: 'a = σ(Wx + b)', data: network() },
  { name: 'Trefoil knot', eq: 'x = (2+cos 3t)·cos 2t', data: knot() },
  { name: 'Loss landscape', eq: 'θ ← θ − η∇L(θ)', data: loss() },
  { name: 'Lorenz attractor', eq: 'order from chaos', data: lorenz() },
];

/* ---------- geometry & shader ---------- */
const geo = new THREE.BufferGeometry();
SHAPES.forEach((s, i) => geo.setAttribute('p' + i, new THREE.BufferAttribute(s.data, 3)));
geo.setAttribute('position', new THREE.BufferAttribute(SHAPES[0].data, 3));
const seed = new Float32Array(N);
for (let i = 0; i < N; i++) seed[i] = Math.random();
geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);

const mat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: {
    uT: { value: 0 }, uP: { value: 0 }, uPx: { value: renderer.getPixelRatio() },
    uMouse: { value: new THREE.Vector2() },
  },
  vertexShader: /* glsl */`
    attribute vec3 p0,p1,p2,p3,p4,p5; attribute float seed;
    uniform float uT,uP,uPx; uniform vec2 uMouse;
    varying vec3 vC;
    vec3 pick(int i){ return i==0?p0: i==1?p1: i==2?p2: i==3?p3: i==4?p4: p5; }
    void main(){
      float i0 = clamp(floor(uP),0.,4.); float f = uP - i0;
      float e = f*f*(3.-2.*f);
      vec3 a = pick(int(i0)), b = pick(int(i0)+1);
      float k = clamp((e*1.6) - seed*0.6, 0., 1.);
      vec3 p = mix(a,b,k);
      float burst = sin(3.14159*clamp(f,0.,1.))*(0.6+seed);
      p += vec3(sin(seed*40.+uT), cos(seed*55.+uT*.8), sin(seed*23.-uT*.6))*burst*0.9;
      p += vec3(sin(uT*.6+seed*30.), cos(uT*.5+seed*20.), sin(uT*.4+seed*10.))*0.03;
      vec4 mv = modelViewMatrix*vec4(p,1.);
      vec2 d = mv.xy/(-mv.z) - uMouse*0.45;
      float push = exp(-dot(d,d)*18.);
      mv.xy += normalize(d+1e-4)*push*0.5;
      gl_Position = projectionMatrix*mv;
      gl_PointSize = (1.5+seed*1.8)*uPx*(9./-mv.z);
      // red core, a few white-hot sparks
      float hot = step(.93, seed) + push*1.5;
      vC = mix(vec3(1.,.0,.2), vec3(1.), clamp(hot,0.,1.)) * (.35+.65*seed);
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vC;
    void main(){
      float d = length(gl_PointCoord-.5);
      if(d>.5) discard;
      gl_FragColor = vec4(vC, smoothstep(.5,.0,d)*.9);
    }`,
});
const points = new THREE.Points(geo, mat);
scene.add(points);

/* ---------- post-processing: bloom ---------- */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.45, 0.6, world.threshold);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------- scene navigation (no page scroll) ---------- */
const LAST = SHAPES.length - 1;
const panels = [...document.querySelectorAll('.panel')];
const pills = [...document.querySelectorAll('.surround')];
const nameEl = document.getElementById('shape-name'), eqEl = document.getElementById('shape-eq');
let idx = 0, target = 0, current = 0;

function go(i) {
  i = Math.max(0, Math.min(LAST, i));
  if (i === idx) return;
  idx = i; target = i;
  panels.forEach((p, k) => p.classList.toggle('on', k === i));
  pills.forEach((p, k) => p.classList.toggle('--selected', k === i));
  nameEl.textContent = SHAPES[i].name; eqEl.textContent = SHAPES[i].eq;
}
pills.forEach((b, i) => b.addEventListener('click', () => go(i)));
const startScene = +new URLSearchParams(location.search).get('scene');   // e.g. ?scene=1 opens Work
if (startScene) { go(startScene); current = target; }

let wheelAcc = 0, wheelLock = 0;
addEventListener('wheel', e => {
  const now = performance.now();
  if (now < wheelLock) return;
  wheelAcc += e.deltaY;
  if (Math.abs(wheelAcc) > 60) { go(idx + Math.sign(wheelAcc)); wheelAcc = 0; wheelLock = now + 900; }
}, { passive: true });
addEventListener('keydown', e => {
  if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key)) go(idx + 1);
  if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) go(idx - 1);
});

/* ---------- drag to rotate (with inertia) + swipe ---------- */
let dragging = false, lx = 0, ly = 0, vx = 0, vy = 0, yaw = 0, pitch = 0, sx = 0, sy = 0;
const cursor = document.getElementById('cursor');
addEventListener('pointerdown', e => {
  if (e.target.closest('button,a')) return;
  dragging = true; lx = sx = e.clientX; ly = sy = e.clientY; cursor.classList.add('down');
});
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const overTV = (x, y) => {
  if (!world.tvGroup) return false;
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  return ray.intersectObject(world.tvGroup, true).length > 0;
};
addEventListener('pointerup', e => {
  cursor.classList.remove('down');
  if (Math.hypot(e.clientX - sx, e.clientY - sy) < 6 && !e.target.closest('button,a') && overTV(e.clientX, e.clientY)) world.pokeTV?.();
  if (dragging && innerWidth <= 800 && Math.abs(e.clientY - sy) > 70 && Math.abs(e.clientY - sy) > Math.abs(e.clientX - sx)) go(idx + (sy > e.clientY ? 1 : -1));
  dragging = false;
});
const mouse = new THREE.Vector2(), mTarget = new THREE.Vector2();
let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
addEventListener('pointermove', e => {
  mTarget.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  tx = e.clientX; ty = e.clientY;
  if (dragging) { vx = (e.clientX - lx) * 0.005; vy = (e.clientY - ly) * 0.005; lx = e.clientX; ly = e.clientY; }
  cursor.classList.toggle('hot', !!e.target.closest('button,a') || overTV(e.clientX, e.clientY));
});

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

/* ---------- quality: auto-downgrade on weak GPUs / phones (override with ?q=low|high) ---------- */
const qParam = new URLSearchParams(location.search).get('q');
let lowQ = false;
function setQuality(low) {
  if (low === lowQ) return; lowQ = low;
  const pr = low ? 1 : Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(pr); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight);
  mat.uniforms.uPx.value = pr;
  bloom.enabled = !low;
  geo.setDrawRange(0, low ? 26000 : N);
  world.setLowQuality?.(low);
}
if (qParam === 'low' || (qParam !== 'high' && (matchMedia('(pointer: coarse)').matches || innerWidth < 800))) setQuality(true);
let qFrames = 0, qAcc = 0;

/* ---------- loop ---------- */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clock = new THREE.Clock();
function frame() {
  const rawDt = clock.getDelta(), dt = Math.min(rawDt, 0.05);
  const t = clock.elapsedTime;
  if (!qParam && !lowQ && t > 3 && qFrames < 90) { qAcc += rawDt; if (++qFrames === 90 && qAcc / 90 > 0.034) setQuality(true); }   // <~30 fps → go light
  current += (target - current) * (reduce ? 1 : 1 - Math.pow(0.015, dt));
  mouse.lerp(mTarget, 1 - Math.pow(0.0005, dt));
  cx += (tx - cx) * (1 - Math.pow(0.0001, dt)); cy += (ty - cy) * (1 - Math.pow(0.0001, dt));
  cursor.style.transform = `translate(${cx}px,${cy}px)`;

  if (dragging) { yaw += vx; pitch += vy; vx *= 0.5; vy *= 0.5; }
  else { yaw += vx; pitch += vy; vx *= 0.94; vy *= 0.94; pitch *= 0.985; }
  pitch = Math.max(-1.1, Math.min(1.1, pitch));

  mat.uniforms.uT.value = reduce ? 0 : t;
  mat.uniforms.uP.value = current;
  mat.uniforms.uMouse.value.copy(mouse);
  points.rotation.y = yaw + (reduce ? 0 : t * 0.05);
  points.rotation.x = pitch - mouse.y * 0.1;
  // travel through the world: sample a path with the scene index
  const path = (a) => { const i = Math.min(Math.floor(current), LAST - 1), f = current - i; return a[i] + (a[i + 1] - a[i]) * f; };
  camera.position.set(path([0, -4, 1, 4, -3, 0]), path([4, 6, 3, 2, 8, 5]), 9 + path([0, -3, 0, 2, -6, 0]));
  camera.lookAt(path([0, -2, 0, 2, -1, 0]), world.lookY + path([0, 1, 0, 0, 3, 0]), -30);
  world.update(t, camera);
  const wide = innerWidth > 800;
  points.position.x += ((wide ? 2.2 : 0) - points.position.x) * 0.05;
  points.position.y += ((wide ? 3.5 : 4.5) - points.position.y) * 0.05;
  bloom.strength = world.bloom + Math.sin(t * 0.8) * 0.05;
  composer.render();
  requestAnimationFrame(frame);
}
frame();

/* ---------- preloader ---------- */
const pre = document.getElementById('preloader'), count = document.getElementById('count');
let n = location.search.includes('nopre') ? 100 : 0;
if (n) pre.style.display = 'none';
const tick = setInterval(() => {
  n = Math.min(100, n + 2 + Math.random() * 6);
  count.textContent = String(Math.floor(n)).padStart(3, '0');
  pre.querySelector('i').style.setProperty('--p', n / 100);
  if (n >= 100) { clearInterval(tick); setTimeout(() => pre.classList.add('done'), 250); }
}, 40);

