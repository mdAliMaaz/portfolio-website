import * as THREE from 'three';
import { createBrokenTV } from './brokenTv.js';
import { createMovers } from './movers.js';
import { createUFO } from './ufo.js';
import { createEquations } from './equations.js';
import { createPolice } from './police.js';
import { createPark } from './park.js';
import { drawMathFit } from './mathText.js';

/* A dark cyberpunk megacity: rain-lashed neon canyon, wet grid street,
   glowing windows, holo-signs (observability × philosophy × math), flying traffic. */

const COMMON = /* glsl */`
  uniform float uT, uFlash; uniform vec3 uCam;
  float h11(float n){ return fract(sin(n*91.345)*47453.5453); }
  float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  vec3 skyColor(vec3 d){
    float y = clamp(d.y,0.,1.);
    vec3 c = mix(vec3(.09,.01,.13), vec3(.004,.004,.02), smoothstep(0.,.55,y));
    c += vec3(.55,.03,.30)*exp(-y*10.)*.12;
    vec3 sd = normalize(vec3(0.,.09,-1.));
    float s = dot(d,sd);
    c += vec3(1.,.05,.3)*pow(max(s,0.),50.)*.35 + vec3(.6,.1,.5)*pow(max(s,0.),8.)*.08;
    float rad = .17, ang = acos(clamp(s,-1.,1.));
    float yy = (d.y - sd.y)/rad;                       // -1..1 across the disc
    float cut = yy < .25 ? step(fract(yy*9.), clamp(.55 + yy*1.4,0.,1.)) : 1.;
    float disc = smoothstep(rad, rad-.004, ang) * cut;
    c = mix(c, mix(vec3(1.,.05,.28), vec3(1.,.55,.15), clamp(yy*.6+.5,0.,1.)), disc);
    vec2 g = vec2(atan(d.z,d.x)*70., d.y*70.);
    vec2 id = floor(g), f = fract(g)-.5; float r = h21(id);
    c += vec3(.35,.4,.85)*uFlash*(.15+.5*exp(-y*2.5));          // lightning lights the clouds
    c += vec3(.8,.9,1.)*step(.988,r)*smoothstep(.2,0.,length(f))*smoothstep(.15,.6,y)*(.5+.5*sin(uT*2.+r*40.));
    return c;
  }
  vec3 fogCol(vec3 wp){ vec3 d=normalize(wp-uCam); return skyColor(normalize(vec3(d.x,.004,d.z))); }
  float fogAmt(vec3 wp){ float d=length(wp-uCam)*.013; return 1.-exp(-d*d); }
`;

export function createWorld(scene) {
  const shared = { uFlash: { value: 0 }, uT: { value: 0 }, uCam: { value: new THREE.Vector3() } };
  const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
  const rand = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const GY = -2; // street level
  const NEON = [0xff1f6b, 0x18d8ff, 0xff2a3f, 0xb455ff, 0xffb02e].map(c => new THREE.Color(c));

  /* sky */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: shared,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: COMMON + 'varying vec3 vD; void main(){ gl_FragColor=vec4(skyColor(normalize(vD)),1.); }',
  }));
  sky.renderOrder = -10; scene.add(sky);

  /* wet neon street */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.ShaderMaterial({
    fog: false, uniforms: shared,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: COMMON + /* glsl */`
      varying vec3 vW;
      float grid(vec2 p,float s,float w){ vec2 q=abs(fract(p/s-.5)-.5)/fwidth(p/s); return 1.-min(min(q.x,q.y)/w,1.); }
      void main(){
        vec2 p = vW.xz;
        float dist = length(vW-uCam);
        vec3 c = vec3(.008,.006,.018);
        float g1 = grid(p,4.,1.2), g2 = grid(p,20.,1.6);
        c += vec3(.8,.05,.45)*g1*.25 + vec3(.1,.8,1.)*g2*.6;
        // reflected glow of the facades, flickering along the street
        float ax = abs(vW.x);
        float n = .5+.5*sin(p.y*.35+h11(floor(p.y/8.))*20.+uT*.7);
        float side = exp(-max(ax-16.,0.)*.12) * smoothstep(8.,16.,ax+8.*0.) ;
        vec3 sc = vW.x<0. ? vec3(1.,.1,.5) : vec3(.1,.7,1.);
        c += sc*side*(.05+.16*n)*(1.-step(0.,-ax+16.)*0.);
        // lane dashes
        float dash = step(.5,fract(p.y/6.))*smoothstep(.35,.2,abs(vW.x))*1.2;
        c += vec3(1.,.15,.25)*dash*.8;
        // puddle sheen: pick up sky colour at grazing angles
        vec3 V = normalize(uCam-vW); float fr = pow(1.-max(V.y,0.),4.);
        vec3 rv = reflect(-V,vec3(0,1,0)); rv.xz += (vec2(sin(p.x*.9+uT*.3),cos(p.y*.8))*.03);
        float puddle = smoothstep(.45,.75,.5+.5*sin(p.x*.23)*sin(p.y*.17+1.3));
        c += skyColor(normalize(rv))*fr*(.12+.3*puddle);
        c += vec3(.25,.3,.6)*uFlash*(.25+.75*fr);
        gl_FragColor = vec4(mix(c, fogCol(vW), fogAmt(vW)),1.);
      }`,
  }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = GY; ground.renderOrder = -9; scene.add(ground);

  /* buildings (instanced, procedural lit windows) */
  const specs = [];
  for (const side of [-1, 1]) {
    for (let z = 24; z > -300;) {
      const w = 6 + rand() * 8, d = 7 + rand() * 10;
      const near = Math.max(0, 1 - Math.abs(z + 60) / 260);
      const h = 14 + Math.pow(rand(), 1.6) * (60 + near * 70);
      specs.push({ x: side * (16 + w / 2), z: z - d / 2, w, d, h });
      z -= d + rand() * 1.5;
    }
    for (let z = 10; z > -320; z -= 14 + rand() * 18) {   // far skyline row
      const w = 10 + rand() * 18, d = 10 + rand() * 14, h = 60 + rand() * 150;
      specs.push({ x: side * (46 + rand() * 50), z, w, d, h });
    }
  }
  const bGeo = new THREE.BoxGeometry(1, 1, 1);
  const seeds = new Float32Array(specs.length);
  const bMesh = new THREE.InstancedMesh(bGeo, new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: /* glsl */`
      attribute float aSeed; varying vec2 vUv; varying float vSeed, vTop, vFace; varying vec3 vW;
      void main(){
        vec3 sz = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec4 wp = modelMatrix*instanceMatrix*vec4(position,1.);
        float fw = abs(normal.x)>.5 ? sz.z : sz.x;
        vUv = vec2(uv.x*fw, uv.y*sz.y); vSeed=aSeed; vTop=step(.5,normal.y); vFace=abs(normal.x); vW=wp.xyz;
        gl_Position = projectionMatrix*viewMatrix*wp;
      }`,
    fragmentShader: COMMON + /* glsl */`
      varying vec2 vUv; varying float vSeed, vTop, vFace; varying vec3 vW;
      void main(){
        vec2 cs = vec2(1.5,2.2);
        vec2 cell = floor(vUv/cs), f = fract(vUv/cs);
        float win = step(.18,f.x)*step(f.x,.82)*step(.22,f.y)*step(f.y,.78);
        float r = h21(cell+vSeed*37.), r2 = h21(cell.yx*1.7+vSeed*11.);
        float lit = step(.5,r);
        float flick = .75+.25*sin(uT*(.6+r*2.5)+r*60.);
        flick *= step(.003, fract(uT*.07+r)); // occasional blackout
        vec3 wc = r2<.38? vec3(1.,.08,.45) : r2<.68? vec3(.08,.75,1.) : r2<.86? vec3(1.,.05,.15) : vec3(1.,.7,.2);
        vec3 c = vec3(.012,.012,.03) + vFace*vec3(.01,.0,.02);
        c += win*lit*wc*flick*.85*(1.-vTop);
        // street-level spill
        float gh = clamp((vW.y-(-2.))/40.,0.,1.);
        c += (vW.x<0.? vec3(.5,.04,.25):vec3(.03,.3,.5))*(1.-gh)*(1.-gh)*.16*(1.-vTop);
        // rooftop edge beacons
        c += vec3(1.,.05,.2)*vTop*.12;
        c += vec3(.35,.4,.75)*uFlash*(.2+.5*win*lit)*(1.-vTop*.5);
        gl_FragColor = vec4(mix(c, fogCol(vW), fogAmt(vW)),1.);
      }`,
  }), specs.length);
  const m = new THREE.Matrix4();
  specs.forEach((s, i) => {
    m.compose(new THREE.Vector3(s.x, GY + s.h / 2, s.z), new THREE.Quaternion(), new THREE.Vector3(s.w, s.h, s.d));
    bMesh.setMatrixAt(i, m); seeds[i] = rand();
  });
  bGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  bMesh.frustumCulled = false; scene.add(bMesh);

  /* neon bars on the street-facing facades */
  const near = specs.filter(s => Math.abs(s.x) < 30 && s.z < 10 && s.z > -200);
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), near.length * 3);
  let bi = 0;
  near.forEach(s => {
    const side = Math.sign(s.x);
    for (let k = 0; k < 3; k++) {
      const vertical = rand() > .45, len = vertical ? 4 + rand() * 18 : 3 + rand() * 6;
      const y = GY + 3 + rand() * Math.max(2, s.h - len - 3), z = s.z + (rand() - .5) * (s.d - 1);
      m.compose(new THREE.Vector3(side * 15.85, y + len / 2, z), new THREE.Quaternion(),
        new THREE.Vector3(.3, vertical ? len : .25, vertical ? .25 : len));
      bars.setMatrixAt(bi, m);
      bars.setColorAt(bi, NEON[Math.floor(rand() * NEON.length)].clone().multiplyScalar(1.6)); bi++;
    }
  });
  bars.frustumCulled = false; scene.add(bars);

  /* holo-signs: observability × philosophy × math */
  const words = [
    'TRACE', 'σ(z) = 1/(1+e^{-z})', 'COGITO', 'L = −Σ y_i log ŷ_i', '監視', 'θ ← θ − η∇L(θ)', 'P99',
    'softmax(z_i) = e^{z_i}/Σ_j e^{z_j}', 'ERGO SUM', '∂L/∂w = ∂L/∂ŷ · ∂ŷ/∂z · ∂z/∂w', 'SLO', 'Attention = softmax(QK^T/√d_k)V',
    'ReLU(x) = max(0, x)', 'D_KL(P‖Q)', 'ΔS ≥ 0',
  ];
  const isMath = w => /[=←≥‖_^]/.test(w);
  const colors = ['#ff1f6b', '#18d8ff', '#ff2a3f', '#b455ff', '#ffb02e'];
  const signs = [];
  words.forEach((wd, i) => {
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 256;
    const g = cv.getContext('2d'); const col = colors[i % colors.length];
    g.fillStyle = col + '22'; g.fillRect(8, 8, 752, 240);
    g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(8, 8, 752, 240);
    g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 24;
    if (isMath(wd)) drawMathFit(g, wd, 384, 130, 78, 700);
    else { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${wd.length > 6 ? 76 : 120}px "Clash Display", system-ui, sans-serif`; g.fillText(wd, 384, 134); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const side = i % 2 ? 1 : -1, sw = 15 + (i % 3) * 2;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw / 3), new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    mesh.position.set(side * 15.6, GY + 8 + (i * 7) % 28, -12 - i * 12);
    mesh.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    mesh.userData = { ph: i * 1.9 };
    scene.add(mesh); signs.push(mesh);
  });

  /* rain */
  const RN = 7000, rp = new Float32Array(RN * 2 * 3), re = new Float32Array(RN * 2), rs = new Float32Array(RN * 2);
  for (let i = 0; i < RN; i++) {
    const x = (Math.random() - .5) * 70, y = Math.random() * 70, z = -Math.random() * 160 + 12, s = Math.random();
    for (let k = 0; k < 2; k++) { rp.set([x, y, z], (i * 2 + k) * 3); re[i * 2 + k] = k; rs[i * 2 + k] = s; }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  rg.setAttribute('e', new THREE.BufferAttribute(re, 1)); rg.setAttribute('s', new THREE.BufferAttribute(rs, 1));
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: `attribute float e,s; uniform float uT, uFlash; uniform vec3 uCam; varying float vA;
      void main(){ vec3 p=position; p.y = mod(p.y - uT*(38.+s*22.), 70.) + (-2.);
        p.x += e*.5; p.y += e*(1.6+s*1.6); p.x += uCam.x; p.z += uCam.z*0.;
        vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vA=(.12+.2*s)*(1.+uFlash*1.5)*smoothstep(160.,20.,-mv.z); }`,
    fragmentShader: 'varying float vA; void main(){ gl_FragColor=vec4(.55,.85,1.,vA); }',
  }));
  rain.frustumCulled = false; scene.add(rain);

  /* flying traffic */
  const CN = 90, cp = new Float32Array(CN * 3), cd = new Float32Array(CN * 3);
  for (let i = 0; i < CN; i++) {
    cp.set([0, 0, 0], i * 3);
    const lane = (rand() - .5) * 2 * 14, y = GY + 4 + rand() * 40, dir = rand() > .5 ? 1 : -1;
    cd.set([lane * (rand() > .6 ? 2.2 : 1), y, dir * (14 + rand() * 24)], i * 3);
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cg.setAttribute('d', new THREE.BufferAttribute(cd, 3));
  const cars = new THREE.Points(cg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uPx: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `attribute vec3 d; uniform float uT,uPx; varying vec3 vC;
      void main(){ float sp=d.z; float z = mod(-sp*uT*(.6) + d.x*13., 360.) ; z = sp>0. ? 40.-z : -320.+z;
        vec3 p=vec3(d.x, d.y, z); vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
        gl_PointSize=min(2.2*uPx*(40./max(-mv.z,1.)),14.); vC = sp>0. ? vec3(1.,.9,.7) : vec3(1.,.05,.15); }`,
    fragmentShader: 'varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5); if(r>.5) discard; gl_FragColor=vec4(vC*1.4,smoothstep(.5,0.,r)); }',
  }));
  cars.frustumCulled = false; scene.add(cars);

  /* lightning: fractal bolt + sky/city flash, with double-flicker strikes */
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MAXSEG = 2600, bpos = new Float32Array(MAXSEG * 6);
  const bgeo = new THREE.BufferGeometry();
  bgeo.setAttribute('position', new THREE.BufferAttribute(bpos, 3)); bgeo.setDrawRange(0, 0);
  const bmat = new THREE.LineBasicMaterial({ color: 0xd6e4ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const bolts = [0, 1, 2].map(k => { const l = new THREE.LineSegments(bgeo, bmat); l.frustumCulled = false; l.visible = false; scene.add(l); return l; });
  const flashLight = new THREE.DirectionalLight(0xa9b9ff, 0); flashLight.position.set(0, 60, 10); scene.add(flashLight);
  let nSeg = 0;
  const addSeg = (a, b) => { if (nSeg >= MAXSEG) return; bpos.set([a.x, a.y, a.z, b.x, b.y, b.z], nSeg * 6); nSeg++; };
  const jag = (a, b, disp, depth, branchP) => {
    if (depth === 0) { addSeg(a, b); return; }
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.x += (rand() - .5) * disp; mid.z += (rand() - .5) * disp * .4;
    jag(a, mid, disp * .55, depth - 1, branchP); jag(mid, b, disp * .55, depth - 1, branchP);
    if (depth >= 2 && rand() < branchP) {
      const dir = b.clone().sub(a); const e = mid.clone().add(new THREE.Vector3((rand() - .5) * dir.length() * 1.1, -dir.length() * (.5 + rand() * .7), (rand() - .5) * dir.length() * .3));
      jag(mid, e, disp * .7, depth - 1, branchP * .5);
    }
  };
  const makeBolt = () => {
    nSeg = 0;
    const x0 = (rand() - .5) * 60, z0 = -90 - rand() * 150, top = new THREE.Vector3(x0, 150, z0);
    jag(top, new THREE.Vector3(x0 + (rand() - .5) * 30, 45 + rand() * 45, z0), 26, 7, .35);
    bgeo.setDrawRange(0, nSeg * 2); bgeo.attributes.position.needsUpdate = true;
    const w = Math.abs(z0) * .0035;                         // thicker when far away
    bolts.forEach((l, i) => l.position.set((i - 1) * w, 0, 0));
  };
  const HOLD = location.search.includes('holdstrike');   // debug: freeze a strike for screenshots
  const pulses = []; let nextStrike = 2.2, showBolt = false, forceNext = false;
  const strike = (t) => {
    showBolt = rand() > .3; if (showBolt) makeBolt();
    const amp = reduce ? .25 : .4 + rand() * .25;
    pulses.length = 0; pulses.push([t, amp], [t + .09, amp * .25], [t + .15, amp], [t + .3 + rand() * .15, amp * .45]);
    nextStrike = t + 3 + rand() * 6;
    api.onStrike?.(amp);
  };
  const stormUpdate = (t) => {
    if (HOLD) { if (!showBolt) { showBolt = true; makeBolt(); } pulses.length = 0; pulses.push([t - .001, .55]); nextStrike = 1e9; }
    if (forceNext) { forceNext = false; strike(t); }
    if (t > nextStrike) strike(t);
    let f = 0;
    for (const [tp, a] of pulses) if (t > tp) f = Math.max(f, a * Math.exp(-(t - tp) * 9));
    shared.uFlash.value = f; flashLight.intensity = f * 3.5;
    const vis = showBolt && f > .09;
    bolts.forEach(l => (l.visible = vis)); bmat.opacity = Math.min(1, f * 2.2);
  };

  const tv = createBrokenTV(scene, GY);
  const movers = createMovers(scene, shared, GY);
  const ufo = createUFO(scene, GY);
  const eqs = createEquations(scene, GY);
  const police = createPolice(scene, GY);
  const park = createPark(scene, GY);

  // UFO tractor-beam abduction: drag the saucer over the broken TV and it lifts into the beam.
  const tvHome = { p: tv.group.position.clone(), rx: tv.group.rotation.x, ry: tv.group.rotation.y, rz: tv.group.rotation.z };
  let grab = 0, lastAbT = 0;
  const abduction = (t) => {
    const dt = Math.min(Math.max(t - lastAbT, 0), 0.05); lastAbT = t;
    const up = ufo.group.position, tp = tv.group.position;
    const horiz = Math.hypot(up.x - tvHome.p.x, up.z - tvHome.p.z);
    const engaged = ufo.dragging && horiz < 8.5 && up.y > tvHome.p.y + 1;
    grab += ((engaged ? 1 : 0) - grab) * (1 - Math.pow(0.02, dt));
    ufo.setAbduct(grab);
    const capX = tvHome.p.x + (up.x - tvHome.p.x) * 0.65, capZ = tvHome.p.z + (up.z - tvHome.p.z) * 0.65, capY = up.y - 7.5;
    tp.x = tvHome.p.x + (capX - tvHome.p.x) * grab;
    tp.z = tvHome.p.z + (capZ - tvHome.p.z) * grab;
    tp.y = tvHome.p.y + (capY - tvHome.p.y) * grab + Math.sin(t * 2.4) * 0.3 * grab;
    if (grab > 0.02) {
      tv.group.rotation.y += dt * 2.4 * grab;
      tv.group.rotation.z = tvHome.rz + Math.sin(t * 3) * 0.3 * grab;
      tv.group.rotation.x = tvHome.rx + Math.sin(t * 2.3) * 0.18 * grab;
    } else {
      tv.group.rotation.x += (tvHome.rx - tv.group.rotation.x) * 0.06;
      tv.group.rotation.y += (tvHome.ry - tv.group.rotation.y) * 0.06;
      tv.group.rotation.z += (tvHome.rz - tv.group.rotation.z) * 0.06;
    }
  };

  const api = {
    lookY: 9, exposure: 0.6, bloom: 0.55, threshold: 0.8,
    update(t, camera) {
      stormUpdate(t); tv.update(t); movers.update(t); ufo.update(t, camera); abduction(t); eqs.update(t); police.update(t); park.update(t);
      shared.uT.value = t; shared.uCam.value.copy(camera.position);
      sky.position.copy(camera.position);
      ground.position.x = camera.position.x; ground.position.z = camera.position.z;
      signs.forEach(s => { s.material.opacity = .75 + .25 * Math.sin(t * 3 + s.userData.ph) * (Math.sin(t * .7 + s.userData.ph) > .92 ? 3 : 1); });
    },
  };
  api.ufo = ufo; api.tvGroup = tv.group; api.pokeTV = tv.poke; api.forceStrike = () => { forceNext = true; };
  api.setLowQuality = low => { movers.setLowQuality(low); eqs.setLowQuality(low); police.setLowQuality(low); park.setLowQuality(low); rain.geometry.setDrawRange(0, low ? Math.floor(RN * 2 * 0.35) : RN * 2); };
  return api;
}
