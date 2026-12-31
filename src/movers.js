import * as THREE from 'three';

/* Extra life for the city: an ad blimp with a searchlight, patrol drones, an elevated train,
   flying cars with real bodies, sweeping searchlights and steam rising from the street. */
export function createMovers(scene, shared, GY) {
  const FOG = 'vec3(.12,.02,.16)';
  const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

  /* ---- searchlight beams (additive cones) ---- */
  const beamMat = c => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(c) } },
    vertexShader: 'varying float vY; void main(){ vY=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 uC; varying float vY; void main(){ gl_FragColor=vec4(uC, pow(1.-vY,1.6)*.2); }',
  });
  const beamGeo = (len, r) => { const g = new THREE.CylinderGeometry(r, 0.3, len, 24, 1, true); g.translate(0, len / 2, 0); return g; };
  const beams = [[-34, 46, -130, 0xff2a8a, 0], [30, 60, -190, 0x18d8ff, 2.1]].map(([x, y, z, c, ph]) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, z);
    pivot.add(new THREE.Mesh(beamGeo(170, 11), beamMat(c))); scene.add(pivot); return { pivot, ph };
  });

  /* ---- blimp with an ad panel + searchlight ---- */
  const blimp = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x2b2e40, roughness: 0.5, metalness: 0.45 });
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), hullMat); hull.scale.set(9, 3, 3); blimp.add(hull);
  [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([fy, fz]) => {                      // tail fins
    const f = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 2), hullMat); f.position.set(-8, fy * 1.6, fz * 1.6); f.rotation.x = fz ? 0 : Math.PI / 2; blimp.add(f);
  });
  const gond = new THREE.Mesh(new THREE.BoxGeometry(3, 0.9, 1.2), hullMat); gond.position.set(0.5, -3.1, 0); blimp.add(gond);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256;
  const g = cv.getContext('2d'); g.fillStyle = '#120208'; g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = '#ff1f5a'; g.lineWidth = 8; g.strokeRect(6, 6, 1012, 244);
  g.fillStyle = '#fff'; g.shadowColor = '#ff1f5a'; g.shadowBlur = 28; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 120px system-ui, sans-serif'; g.fillText('SIGNAL > NOISE', 512, 135);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  [1, -1].forEach(s => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 3.1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    p.position.set(0, 0, s * 3.05); p.rotation.y = s > 0 ? 0 : Math.PI; blimp.add(p);
  });
  [[9.3, 0, 0xff2a3f], [-9.3, 0, 0x18ff9a], [0, 3.1, 0xffffff]].forEach(([x, y, c]) => {   // nav lights
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); l.position.set(x, y, 0); blimp.add(l);
  });
  const blimpBeam = new THREE.Mesh(beamGeo(110, 9), beamMat(0xe8f0ff)); blimpBeam.position.set(2, -3.2, 0); blimpBeam.rotation.z = Math.PI + 0.35; blimp.add(blimpBeam);
  blimp.scale.setScalar(1.7); scene.add(blimp);

  /* ---- elevated train ---- */
  const train = new THREE.Group(), carMat = new THREE.MeshStandardMaterial({ color: 0x1b1d29, roughness: 0.4, metalness: 0.6 });
  for (let i = 0; i < 7; i++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3, 11), carMat); car.position.z = -i * 12; train.add(car);
    [-1, 1].forEach(s => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 9.2), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffb02e : 0x18d8ff, toneMapped: false }));
      w.position.set(s * 1.62, 0.35, -i * 12); train.add(w);
    });
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.1), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); head.position.set(0, 0.2, 5.55); train.add(head);
  train.position.set(-8.5, GY + 26, 0); scene.add(train);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 420), new THREE.MeshBasicMaterial({ color: 0xff2a8a, toneMapped: false }));
  rail.position.set(-8.5, GY + 24.2, -130); scene.add(rail);

  /* ---- patrol drones ---- */
  const DN = 14;
  const drones = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.22, 0.9), new THREE.MeshStandardMaterial({ color: 0x15161d, metalness: 0.6, roughness: 0.4 }), DN);
  const leds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), DN);
  scene.add(drones, leds); drones.frustumCulled = leds.frustumCulled = false;
  const dm = new THREE.Matrix4(), dq = new THREE.Quaternion(), ds = new THREE.Vector3(1.6, 1.6, 1.6), dp = new THREE.Vector3(), lc = new THREE.Color();

  /* ---- flying cars with bodies (underglow + head/tail lights) ---- */
  const CN = 30, cd = new Float32Array(CN * 4);
  for (let i = 0; i < CN; i++) cd.set([(hash(i, 1) - 0.5) * 26, GY + 5 + hash(i, 2) * 34, (hash(i, 3) > 0.5 ? 1 : -1) * (13 + hash(i, 4) * 22), hash(i, 5) * 3], i * 4);
  const carGeo = new THREE.BoxGeometry(1.7, 0.5, 3.6);
  carGeo.setAttribute('d', new THREE.InstancedBufferAttribute(cd, 4));
  const cars = new THREE.InstancedMesh(carGeo, new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `attribute vec4 d; uniform float uT; varying vec3 vC; varying float vD;
      void main(){
        float sp=d.z; float z=mod(-sp*uT*.6 + d.x*13., 360.); z = sp>0. ? 40.-z : -320.+z;
        vec3 p = position + vec3(d.x, d.y + sin(uT*1.3+d.x)*.15, z);
        vec4 mv = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; vD=-mv.z;
        float front = sp>0. ? -position.z : position.z;
        vec3 glow = d.w<1. ? vec3(1.,.1,.5) : d.w<2. ? vec3(.1,.8,1.) : vec3(1.,.65,.15);
        vec3 c = vec3(.025,.025,.04);
        c += glow*step(position.y,-.2)*1.4;                       // underglow
        c += vec3(1.,.95,.8)*step(1.5,front)*step(abs(position.x),.7)*2.2*step(.0,position.y+.2);
        c += vec3(1.,.05,.1)*step(front,-1.5)*2.2*step(.0,position.y+.2);
        vC = c; }`,
    fragmentShader: `varying vec3 vC; varying float vD; void main(){ gl_FragColor=vec4(mix(vC, ${FOG}, 1.-exp(-vD*vD*.00017)),1.); }`,
  }), 1);
  // single draw: one instance per car is expressed through the instanceMatrix identity + attribute d
  cars.count = CN; for (let i = 0; i < CN; i++) cars.setMatrixAt(i, new THREE.Matrix4());
  cars.frustumCulled = false; scene.add(cars);

  /* ---- steam from street grates ---- */
  const SN = 160, sp = new Float32Array(SN * 3), ss = new Float32Array(SN);
  for (let i = 0; i < SN; i++) { sp.set([(hash(i, 7) > 0.5 ? 1 : -1) * (4 + hash(i, 8) * 9), GY, -6 - hash(i, 9) * 85], i * 3); ss[i] = hash(i, 10); }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('s', new THREE.BufferAttribute(ss, 1));
  const steam = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uPx: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `attribute float s; uniform float uT,uPx; varying float vA;
      void main(){ float life=fract(uT*(.08+s*.06)+s*9.); vec3 p=position; p.y+=life*9.; p.x+=sin(uT*.4+s*20.)*life*2.2; p.z+=cos(uT*.3+s*15.)*life;
        vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(10.+life*50.)*uPx*(12./-mv.z); vA=sin(life*3.14159)*.22; }`,
    fragmentShader: 'varying float vA; void main(){ float r=length(gl_PointCoord-.5); if(r>.5) discard; gl_FragColor=vec4(.85,.5,.9,smoothstep(.5,0.,r)*vA); }',
  }));
  steam.frustumCulled = false; scene.add(steam);

  return {
    update(t) {
      // blimp drifts down the canyon toward the viewer, then loops
      const bp = (t * 5.5) % 330, bz = -270 + bp;
      blimp.position.set(-14 + bp * 0.07, GY + 50 + Math.sin(t * 0.3) * 1.2, bz); blimp.rotation.y = -0.6 + Math.sin(t * 0.1) * 0.05;
      blimp.visible = bz < 12;
      // train passes every ~18 s
      const tp = (t * 46) % 830, tz = -350 + tp; train.position.z = tz; train.visible = tz > -360 && tz < 130 + 84;
      // searchlights sweep
      beams.forEach(({ pivot, ph }) => { pivot.rotation.z = Math.sin(t * 0.35 + ph) * 0.45; pivot.rotation.x = Math.cos(t * 0.27 + ph) * 0.3; });
      // drones patrol Lissajous paths between the facades
      for (let i = 0; i < DN; i++) {
        const a = 0.25 + (i % 5) * 0.07, b = 0.3 + (i % 3) * 0.09, ph = i * 1.9;
        dp.set(Math.sin(t * a + ph) * 12, GY + 9 + (i % 5) * 6 + Math.sin(t * b + ph) * 2, -22 - i * 11 + Math.cos(t * a * 0.8 + ph) * 6);
        dm.compose(dp, dq, ds); drones.setMatrixAt(i, dm);
        dm.compose(dp.clone().add(new THREE.Vector3(0, -0.28, 0)), dq, ds); leds.setMatrixAt(i, dm);
        leds.setColorAt(i, lc.setHex(Math.sin(t * 5 + ph) > 0 ? 0xff2a3f : 0x18d8ff).multiplyScalar(2.4));
      }
      drones.instanceMatrix.needsUpdate = leds.instanceMatrix.needsUpdate = true; leds.instanceColor.needsUpdate = true;
    },
    setLowQuality(low) {
      cars.count = low ? 12 : CN; steam.visible = !low; beams.forEach(b => (b.pivot.visible = !low));
    },
  };
}
