import * as THREE from 'three';

/* A twilight utopia: low coral sun, glass-calm sea, floating green islands,
   a ring-portal, drifting clouds and fireflies. Everything is procedural. */

const SKY_GLSL = /* glsl */`
  uniform vec3 uSunDir, uHorizon, uMid, uTop, uSunCol;
  uniform float uT;
  float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  vec3 skyColor(vec3 d){
    float y = clamp(d.y,0.,1.);
    vec3 c = mix(uHorizon, uMid, smoothstep(0.,.28,y));
    c = mix(c, uTop, smoothstep(.2,.9,y));
    float s = max(dot(d,uSunDir),0.);
    c += uSunCol*(pow(s,6.)*.28 + pow(s,64.)*.7);
    c = mix(c, uSunCol*1.8, smoothstep(.9993,.9997,s));          // sun disc
    // stars
    vec2 g = vec2(atan(d.z,d.x)*60., d.y*60.);
    vec2 id = floor(g), f = fract(g)-.5;
    float r = h21(id);
    float star = step(.985,r) * smoothstep(.22,.0,length(f)) * (.6+.4*sin(uT*2.+r*50.));
    c += vec3(.9,.95,1.)*star*smoothstep(.12,.5,y);
    return c;
  }`;

export function createWorld(scene) {
  const col = h => new THREE.Color(h);
  const shared = {
    uT: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.28, 0.045, -1).normalize() },
    uHorizon: { value: col(0xe0503f) },
    uMid: { value: col(0x5b2a86) },
    uTop: { value: col(0x040613) },
    uSunCol: { value: col(0xff3b30) },
  };

  scene.fog = new THREE.FogExp2(0x4a2262, 0.0085);

  /* sky dome */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(700, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: shared,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: SKY_GLSL + 'varying vec3 vD; void main(){ gl_FragColor=vec4(skyColor(normalize(vD)),1.); }',
    })
  );
  sky.renderOrder = -10;
  scene.add(sky);

  /* water: reflects the sky through a rippled normal */
  const waterY = -14;
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 1400),
    new THREE.ShaderMaterial({
      fog: false, uniforms: { ...shared, uCam: { value: new THREE.Vector3() }, uDeep: { value: col(0x070514) } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: SKY_GLSL + /* glsl */`
        varying vec3 vW; uniform vec3 uCam, uDeep;
        void main(){
          vec2 p = vW.xz;
          float dx = cos(p.x*.35+uT*.6)*.35 + cos((p.x+p.y)*.2+uT*.3)*.2 + cos(p.x*1.7+p.y*.9+uT*1.2)*.08;
          float dz = cos(p.y*.5-uT*.5)*.5 + cos((p.x+p.y)*.2+uT*.3)*.2 + cos(p.y*1.3-p.x*.6-uT)*.08;
          float att = 1./(1.+length(uCam-vW)*.03);
          vec3 n = normalize(vec3(-dx*.08*att,1.,-dz*.08*att));
          vec3 V = normalize(uCam - vW);
          vec3 r = reflect(-V,n); r.y = abs(r.y);
          float fr = .08 + .92*pow(1.-max(dot(n,V),0.),3.);
          vec3 c = mix(uDeep, skyColor(r), clamp(fr,0.,1.));
          gl_FragColor = vec4(c,1.);
        }`,
    })
  );
  water.rotation.x = -Math.PI / 2; water.position.y = waterY; water.renderOrder = -9;
  scene.add(water);

  /* lights */
  scene.add(new THREE.HemisphereLight(0xffa090, 0x4a2a80, 1.6));
  const sun = new THREE.DirectionalLight(0xff6a50, 2.4);
  sun.position.copy(shared.uSunDir.value).multiplyScalar(100).setY(25);
  const fill = new THREE.DirectionalLight(0xb48cff, 1.1); fill.position.set(10, 20, 60); scene.add(fill);
  scene.add(sun);

  /* deterministic noise */
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

  /* islands */
  const islands = [];
  const defs = [
    [-16, -3, -30, 5.5], [14, -0.5, -38, 7], [-1, -5, -62, 10], [-34, 1, -66, 7.5],
    [34, -4, -56, 5.5], [8, 2.5, -24, 2.6], [-9, -6, -20, 2.2], [22, 4, -78, 4],
  ];
  const grass = [new THREE.Color(0x2fe6a8), new THREE.Color(0x7bf0b6), new THREE.Color(0x1fb3a3)];
  const rock = [new THREE.Color(0x2a1c46), new THREE.Color(0x4a2d63)];
  defs.forEach(([x, y, z, r], i) => {
    const h = r * 1.15;
    const g = new THREE.CylinderGeometry(r, r * 0.1, h, 11, 4);
    const pos = g.attributes.position, colors = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) {
      let px = pos.getX(k), py = pos.getY(k), pz = pos.getZ(k);
      const top = py > h / 2 - 0.001;
      const n = hash(px, py, pz + i);
      const t = (py + h / 2) / h;                      // 0 bottom → 1 top
      const wob = 1 + (n - 0.5) * 0.28 * (1 - t * 0.6);
      px *= wob; pz *= wob;
      if (!top) py += (hash(pz, px, py) - 0.5) * 0.4;
      else py += Math.sin(px * 0.8) * Math.cos(pz * 0.8) * r * 0.05;
      pos.setXYZ(k, px, py, pz);
      const c = top ? grass[(i + k) % 3] : rock[t > 0.7 ? 1 : 0].clone().multiplyScalar(0.5 + t * 0.8);
      colors.set([c.r, c.g, c.b], k * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0 })));

    // trees
    const nt = Math.floor(r * 2.2);
    const tg = new THREE.ConeGeometry(0.35, 1.3, 6);
    const trees = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0x1ad1a0, emissive: 0x0b4a45, flatShading: true }), nt);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    for (let k = 0; k < nt; k++) {
      const a = hash(k, i, 1) * Math.PI * 2, d = Math.sqrt(hash(k, i, 2)) * r * 0.78, s = 0.6 + hash(k, i, 3) * (0.7 + r * 0.06);
      p.set(Math.cos(a) * d, h / 2 + 0.55 * s, Math.sin(a) * d); sc.set(s, s * (1 + hash(k, i, 4)), s);
      m.compose(p, q, sc); trees.setMatrixAt(k, m);
    }
    grp.add(trees);
    grp.position.set(x, y, z);
    scene.add(grp);
    islands.push({ grp, y, ph: i * 1.7, r, h });
  });

  /* a luminous spire + ring portal on the great island */
  const big = islands[2];
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.5, 9, 6), new THREE.MeshBasicMaterial({ color: 0xffe8e0 }));
  spire.position.set(-2.5, big.h / 2 + 4.5, 0); big.grp.add(spire);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.12, 12, 96), new THREE.MeshBasicMaterial({ color: 0xff2a3f }));
  ring.position.set(2.5, big.h / 2 + 5, 0); big.grp.add(ring);
  const ring2 = ring.clone(); ring2.scale.setScalar(0.72); ring2.material = new THREE.MeshBasicMaterial({ color: 0xffd0c8 });
  ring2.position.copy(ring.position); big.grp.add(ring2);

  /* clouds */
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const cg = cv.getContext('2d'), grd = cg.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,.9)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  cg.fillStyle = grd; cg.fillRect(0, 0, 128, 128);
  const cloudTex = new THREE.CanvasTexture(cv);
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cloudTex, transparent: true, depthWrite: false,
      color: new THREE.Color().setHSL(0.93 + hash(i, 1, 1) * 0.06, 0.6, 0.35 + hash(i, 2, 2) * 0.2),
      opacity: 0.18 + hash(i, 3, 3) * 0.2,
    }));
    const w = 30 + hash(i, 4, 4) * 50;
    s.scale.set(w, w * 0.28, 1);
    s.position.set((hash(i, 5, 5) - 0.5) * 220, 6 + hash(i, 6, 6) * 34, -50 - hash(i, 7, 7) * 140);
    scene.add(s); clouds.push(s);
  }

  /* fireflies — drifting upward over the sea */
  const FN = 500, fp = new Float32Array(FN * 3), fs = new Float32Array(FN);
  for (let i = 0; i < FN; i++) {
    fp.set([(hash(i, 1, 9) - 0.5) * 90, waterY + hash(i, 2, 9) * 30, -10 - hash(i, 3, 9) * 70], i * 3); fs[i] = hash(i, 4, 9);
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('seed', new THREE.BufferAttribute(fs, 1));
  const flies = new THREE.Points(fg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: shared.uT, uPx: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `attribute float seed; uniform float uT,uPx; varying float vA;
      void main(){ vec3 p=position; p.y = mod(p.y+uT*(.4+seed*.6)+30., 32.) - 9.; p.x+=sin(uT*.5+seed*30.)*1.5; p.z+=cos(uT*.4+seed*20.)*1.5;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(2.+seed*3.)*uPx*(30./-mv.z);
        vA=.5+.5*sin(uT*2.+seed*40.); }`,
    fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor=vec4(1.,.82,.6,smoothstep(.5,0.,d)*vA*.8); }`,
  }));
  flies.frustumCulled = false;
  scene.add(flies);

  return {
    update(t, camera) {
      shared.uT.value = t;
      sky.position.copy(camera.position);
      water.position.x = camera.position.x; water.position.z = camera.position.z;
      water.material.uniforms.uCam.value.copy(camera.position);
      islands.forEach(({ grp, y, ph }, i) => {
        grp.position.y = y + Math.sin(t * 0.35 + ph) * 0.5;
        grp.rotation.y = t * 0.02 * (i % 2 ? 1 : -1) + ph;
      });
      ring.rotation.y = t * 0.3; ring2.rotation.x = t * 0.4;
      clouds.forEach((c, i) => { c.position.x += 0.004 * (1 + (i % 3)); if (c.position.x > 120) c.position.x = -120; });
    },
  };
}
