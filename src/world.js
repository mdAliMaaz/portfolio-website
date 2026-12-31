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

    // blossom (pink) trees scattered among the green
    const nb = Math.max(1, Math.floor(nt / 3));
    const blossom = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0xff92c6, emissive: 0x7a2a58, emissiveIntensity: 0.7, flatShading: true }), nb);
    for (let k = 0; k < nb; k++) {
      const a = hash(k, i, 5) * Math.PI * 2, d = Math.sqrt(hash(k, i, 6)) * r * 0.7, s = 0.7 + hash(k, i, 7) * (0.6 + r * 0.05);
      p.set(Math.cos(a) * d, h / 2 + 0.6 * s, Math.sin(a) * d); sc.set(s, s * (1.2 + hash(k, i, 8)), s);
      m.compose(p, q, sc); blossom.setMatrixAt(k, m);
    }
    grp.add(blossom);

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

  const PX = Math.min(devicePixelRatio, 2);
  const glowTex = cloudTex; // soft white radial, tinted per use

  /* ---- celestial backdrop: a ringed planet, a moon and aurora, kept in the sky as the camera travels ---- */
  const celestial = new THREE.Group();
  scene.add(celestial);

  const pcv = document.createElement('canvas'); pcv.width = pcv.height = 256;
  const pg = pcv.getContext('2d');
  pg.save(); pg.translate(128, 128); pg.rotate(-0.42); pg.scale(1, 0.33);
  pg.lineWidth = 9; pg.strokeStyle = 'rgba(206,176,255,.45)'; pg.beginPath(); pg.arc(0, 0, 112, 0, 7); pg.stroke();
  pg.lineWidth = 3; pg.strokeStyle = 'rgba(255,225,245,.3)'; pg.beginPath(); pg.arc(0, 0, 128, 0, 7); pg.stroke();
  pg.restore();
  const pr = pg.createRadialGradient(98, 94, 8, 128, 128, 82);
  pr.addColorStop(0, '#fdeaf4'); pr.addColorStop(.5, '#d6a6ea'); pr.addColorStop(1, '#4e357f');
  pg.fillStyle = pr; pg.beginPath(); pg.arc(128, 128, 80, 0, 7); pg.fill();
  pg.save(); pg.translate(128, 128); pg.rotate(-0.42); pg.scale(1, 0.33);
  pg.lineWidth = 9; pg.strokeStyle = 'rgba(232,205,255,.55)'; pg.beginPath(); pg.arc(0, 0, 112, 0.18 * Math.PI, 0.82 * Math.PI); pg.stroke();
  pg.restore();
  const planet = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(pcv), transparent: true, depthWrite: false, fog: false, opacity: 0.92 }));
  planet.scale.set(150, 150, 1); planet.position.set(150, 150, -330); planet.renderOrder = -8; celestial.add(planet);

  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0e6, transparent: true, depthWrite: false, fog: false, opacity: 0.75, blending: THREE.AdditiveBlending }));
  moon.scale.set(30, 30, 1); moon.position.set(-150, 135, -345); moon.renderOrder = -8; celestial.add(moon);

  const auroraMat = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uT: shared.uT },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; uniform float uT;
      void main(){
        float x=vU.x*7.;
        float warp=sin(x*1.3+uT*.25)+.5*sin(x*2.7-uT*.17);
        float bands=.5+.5*sin(x*22.+warp*2.+uT*.4);
        float ray=pow(bands,2.);
        float fade=smoothstep(0.,.18,vU.y)*smoothstep(1.,.45,vU.y);
        vec3 c=mix(vec3(.25,1.,.6), vec3(.7,.35,1.), vU.x+.15*sin(uT*.1));
        float a=ray*fade*.42;
        gl_FragColor=vec4(c*a*2.2, a);
      }`,
  });
  const auroras = [];
  [[-30, 150, -300, 0.25], [70, 170, -290, -0.3]].forEach(([x, y, z, rot]) => {
    const a = new THREE.Mesh(new THREE.PlaneGeometry(420, 150), auroraMat());
    a.position.set(x, y, z); a.rotation.y = rot; a.renderOrder = -7; celestial.add(a); auroras.push(a);
  });

  /* ---- distant mountain silhouette ring around the horizon ---- */
  const mountains = (() => {
    const R = 175, N = 150, baseY = waterY - 4;
    const v = [], c = [];
    const sunAz = Math.atan2(shared.uSunDir.value.x, shared.uSunDir.value.z);
    const peak = i => {
      const a = i / N * Math.PI * 2;
      const n = Math.sin(a * 3.1) + 0.6 * Math.sin(a * 6.7 + 1.3) + 0.3 * Math.sin(a * 13.1) + hash(i, 7, 3) * 0.8;
      return { a, h: baseY + 16 + (n * .5 + .5) * 30 };
    };
    const vtx = (a, y) => v.push(Math.cos(a) * R, y, Math.sin(a) * R);
    const colAt = (a, top) => {
      const base = (top ? new THREE.Color(0x120a24) : new THREE.Color(0x3a2b5c));
      const warm = Math.max(0, Math.cos(a - sunAz));
      const cc = base.lerp(new THREE.Color(0xff6a50), warm * (top ? .35 : .12));
      c.push(cc.r, cc.g, cc.b);
    };
    for (let i = 0; i < N; i++) {
      const p0 = peak(i), p1 = peak((i + 1) % N), a1 = (i + 1) / N * Math.PI * 2;
      vtx(p0.a, baseY); colAt(p0.a, false); vtx(a1, baseY); colAt(a1, false); vtx(a1, p1.h); colAt(a1, true);
      vtx(p0.a, baseY); colAt(p0.a, false); vtx(a1, p1.h); colAt(a1, true); vtx(p0.a, p0.h); colAt(p0.a, true);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false }));
    m.renderOrder = -6; scene.add(m); return m;
  })();

  /* ---- waterfalls cascading off a few islands into mist ---- */
  const waterfalls = [];
  [islands[2], islands[1], islands[3]].forEach((isl, idx) => {
    const top = isl.y - isl.h / 2 + 0.5, bot = waterY + 0.3, spread = isl.r * 0.18, n = 240;
    const pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = (hash(i, idx, 1) - .5) * spread; pos[i * 3 + 2] = (hash(i, idx, 2) - .5) * spread; seed[i] = hash(i, idx, 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: shared.uT, uPx: { value: PX }, uTop: { value: top }, uBot: { value: bot } },
      vertexShader: `attribute float seed; uniform float uT,uPx,uTop,uBot; varying float vA;
        void main(){ float span=uTop-uBot; float prog=fract(seed+uT*0.55);
          vec3 p=position; p.y=uTop-prog*span; float w=0.3+prog*prog*1.6;
          p.x+=sin(seed*50.+uT*2.)*w; p.z+=cos(seed*40.+uT*2.)*w*0.5;
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
          gl_PointSize=(2.5+seed*2.)*uPx*(42./-mv.z); vA=smoothstep(0.,.1,prog)*(1.-prog*0.7); }`,
      fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5); if(d>.5)discard; gl_FragColor=vec4(0.75,0.95,1.,smoothstep(.5,0.,d)*vA*0.8); }`,
    }));
    pts.frustumCulled = false; pts.position.set(isl.grp.position.x, 0, isl.grp.position.z); scene.add(pts);
    const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xbfe8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4 }));
    mist.scale.set(spread * 6, 6, 1); mist.position.set(isl.grp.position.x, bot + 2, isl.grp.position.z); scene.add(mist);
    waterfalls.push({ mist });
  });

  /* ---- sky lanterns rising over the sea ---- */
  const LN = 46, lp = new Float32Array(LN * 3), lsd = new Float32Array(LN);
  for (let i = 0; i < LN; i++) { lp.set([(hash(i, 2, 5) - .5) * 180, hash(i, 3, 5) * 70, -10 - hash(i, 4, 5) * 110], i * 3); lsd[i] = hash(i, 5, 5); }
  const lgeo = new THREE.BufferGeometry();
  lgeo.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lgeo.setAttribute('seed', new THREE.BufferAttribute(lsd, 1));
  const lanterns = new THREE.Points(lgeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: shared.uT, uPx: { value: PX } },
    vertexShader: `attribute float seed; uniform float uT,uPx; varying float vF;
      void main(){ vec3 p=position; p.y=mod(p.y+uT*(1.+seed*1.5), 74.)-6.; p.x+=sin(uT*.3+seed*30.)*2.; p.z+=cos(uT*.25+seed*20.)*2.;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(6.+seed*6.)*uPx*(34./-mv.z); vF=.7+.3*sin(uT*4.+seed*60.); }`,
    fragmentShader: `varying float vF; void main(){ float d=length(gl_PointCoord-.5); if(d>.5)discard; float core=smoothstep(.5,0.,d); vec3 c=mix(vec3(1.,.5,.15), vec3(1.,.85,.5), core); gl_FragColor=vec4(c, core*vF); }`,
  }));
  lanterns.frustumCulled = false; scene.add(lanterns);

  /* ---- drifting cherry-blossom petals (follow the camera) ---- */
  const petCv = document.createElement('canvas'); petCv.width = petCv.height = 64;
  const px2 = petCv.getContext('2d'), pgr = px2.createRadialGradient(32, 24, 2, 32, 34, 30);
  pgr.addColorStop(0, 'rgba(255,225,240,.95)'); pgr.addColorStop(1, 'rgba(255,150,205,0)');
  px2.fillStyle = pgr; px2.beginPath(); px2.ellipse(32, 34, 13, 26, 0, 0, 7); px2.fill();
  const petalTex = new THREE.CanvasTexture(petCv);
  const PETN = 200, pp = new Float32Array(PETN * 3), psd = new Float32Array(PETN);
  for (let i = 0; i < PETN; i++) { pp.set([(hash(i, 1, 6) - .5) * 90, hash(i, 2, 6) * 55, -70 + hash(i, 3, 6) * 80], i * 3); psd[i] = hash(i, 4, 6); }
  const petG = new THREE.BufferGeometry();
  petG.setAttribute('position', new THREE.BufferAttribute(pp, 3)); petG.setAttribute('seed', new THREE.BufferAttribute(psd, 1));
  const petals = new THREE.Points(petG, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: shared.uT, uPx: { value: PX }, uTex: { value: petalTex } },
    vertexShader: `attribute float seed; uniform float uT,uPx; varying float vS;
      void main(){ vec3 p=position; float span=58.; p.y=span-mod(uT*(2.+seed*2.)+seed*span, span)-6.;
        p.x+=sin(uT*(.6+seed)+seed*30.)*3.; p.z+=cos(uT*.5+seed*25.)*2.;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(7.+seed*7.)*uPx*(34./-mv.z); vS=seed; }`,
    fragmentShader: `uniform float uT; uniform sampler2D uTex; varying float vS;
      void main(){ float an=uT*(1.+vS*2.)+vS*6.28; vec2 uv=gl_PointCoord-.5; mat2 R=mat2(cos(an),-sin(an),sin(an),cos(an)); uv=R*uv+.5; vec4 t=texture2D(uTex,uv); if(t.a<.02)discard; gl_FragColor=vec4(t.rgb, t.a*0.85); }`,
  }));
  petals.frustumCulled = false; const petalGrp = new THREE.Group(); petalGrp.add(petals); scene.add(petalGrp);

  /* ---- flocks of flapping birds ---- */
  const wingGeo = sx => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, 0, 0, -0.5, sx * 2.6, 0, 0.1], 3)); return g; };
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x140b20, side: THREE.DoubleSide });
  const makeBird = () => { const g = new THREE.Group(); const wl = new THREE.Mesh(wingGeo(-1), birdMat), wr = new THREE.Mesh(wingGeo(1), birdMat); g.add(wl, wr); return { g, wl, wr }; };
  const flocks = [
    { y: 34, z: -55, dir: 1, spd: 7, span: 260, off: 0, n: 12 },
    { y: 46, z: -82, dir: -1, spd: 5.5, span: 300, off: 120, n: 9 },
  ];
  const birds = [];
  flocks.forEach((fl, fi) => { for (let k = 0; k < fl.n; k++) { const b = makeBird(); b.g.scale.setScalar(0.5 + hash(k, fi, 2) * 0.5); scene.add(b.g); birds.push({ ...b, fl, k, ph: k * 0.5 + fi }); } });

  /* ---- upgrade the ring-portal: orbiting energy + a soft glow ---- */
  const PO = 140, op = new Float32Array(PO * 3), osd = new Float32Array(PO);
  for (let i = 0; i < PO; i++) osd[i] = hash(i, 9, 1);
  const og = new THREE.BufferGeometry();
  og.setAttribute('position', new THREE.BufferAttribute(op, 3)); og.setAttribute('seed', new THREE.BufferAttribute(osd, 1));
  const portalOrbit = new THREE.Points(og, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: shared.uT, uPx: { value: PX } },
    vertexShader: `attribute float seed; uniform float uT,uPx; varying float vA;
      void main(){ float an=seed*6.2831+uT*(0.6+seed*0.4); float rad=4.0+sin(seed*20.+uT)*0.5;
        vec3 p=vec3(cos(an)*rad, sin(an)*rad, sin(seed*30.+uT*0.5)*0.4);
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(2.+seed*3.)*uPx*(40./-mv.z); vA=.5+.5*sin(uT*3.+seed*40.); }`,
    fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5); if(d>.5)discard; gl_FragColor=vec4(1.,.6,.72, smoothstep(.5,0.,d)*vA); }`,
  }));
  portalOrbit.frustumCulled = false; portalOrbit.position.copy(ring.position); big.grp.add(portalOrbit);
  const portalGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff5a7a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 }));
  portalGlow.scale.set(13, 13, 1); portalGlow.position.copy(ring.position); big.grp.add(portalGlow);

  /* ---- a glowing roller coaster rising over the sea ---- */
  const lit = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  const strut = (a, b, r, mat) => { const d = new THREE.Vector3().subVectors(b, a), len = d.length(); const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 7), mat); mesh.position.copy(a).addScaledVector(d, 0.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); return mesh; };
  const coaster = (() => {
    const grp = new THREE.Group(); grp.position.set(46, waterY, -62); grp.rotation.y = -0.42; grp.scale.setScalar(0.85);
    const P = [
      [-36, 1, 0], [-36, 34, 0], [-29, 37, 1], [-19, 10, 0], [-11, 4, -1],
      [-6, 7, 0], [1, 11, 0], [9, 17, 1], [14, 27, 1], [8, 34, 0],
      [-2, 31, -1], [-3, 21, 0], [5, 13, 0], [12, 9, 0],
      [20, 6, 0], [27, 13, 0], [34, 5, 0], [41, 10, 0], [47, 3, 0],
      [49, 2, -9], [25, 2, -11], [-8, 2, -10], [-34, 2, -5], [-39, 1, -2],
    ].map(p => new THREE.Vector3(...p));
    const curve = new THREE.CatmullRomCurve3(P, true, 'catmullrom', 0.5);
    let minY = 1e9, maxY = -1e9; curve.getPoints(200).forEach(p => { minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); });
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 360, 0.42, 6, true), lit(0xffd27a)));
    const rail2 = new THREE.Mesh(new THREE.TubeGeometry(curve, 360, 0.2, 5, true), lit(0xff8fc8)); rail2.position.y = 1.1; grp.add(rail2);
    const tieMat = lit(0x2fe6a8), colMat = lit(0x8a6ad8), N = 120;
    for (let i = 0; i < N; i++) {
      const u = i / N, p = curve.getPointAt(u);
      if (i % 3 === 0) { const tie = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.3, 0.25), tieMat); tie.position.copy(p).y += 0.55; grp.add(tie); }
      if (i % 6 === 0 && p.y > 4 && p.z > -4) grp.add(strut(new THREE.Vector3(p.x, 0, p.z), new THREE.Vector3(p.x, p.y, p.z), 0.35, colMat));
    }
    const car = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 2.2), lit(0xfff2d0)); grp.add(car);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffd27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 })); glow.scale.set(10, 10, 1); grp.add(glow);
    const TR = 10, trail = [];
    for (let i = 0; i < TR; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffb86a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.scale.setScalar(4); grp.add(s); trail.push(s); }
    scene.add(grp);
    return { curve, car, glow, trail, minY, maxY, u: 0, last: 0 };
  })();
  const _cp = new THREE.Vector3(), _ct = new THREE.Vector3(), _cup = new THREE.Vector3(0, 1, 0), _c0 = new THREE.Vector3(), _cm = new THREE.Matrix4();

  /* ---- a giant wheel over the sea on the left ---- */
  const wheel = (() => {
    const WPAL = [0xff8fc8, 0x2fe6a8, 0xffd27a, 0xb48cff, 0x8fd8ff];
    const R = 44, W = R * 0.16, hubY = R + 5;
    const grp = new THREE.Group(); grp.position.set(-50, waterY, -70); grp.rotation.y = 0.3;
    const spin = new THREE.Group(); spin.position.y = hubY; grp.add(spin);
    const rimMat = lit(0xff8fc8), innMat = lit(0xb48cff), spokeMat = lit(0x2fe6a8);
    [-W / 2, W / 2].forEach(z => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.7, 8, 90), rimMat); rim.position.z = z; spin.add(rim);
      const inn = new THREE.Mesh(new THREE.TorusGeometry(R * 0.5, 0.45, 8, 60), innMat); inn.position.z = z; spin.add(inn);
    });
    const NS = 18, sg = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < NS; i++) {
      const a = i / NS * Math.PI * 2;
      const sp = new THREE.Mesh(sg, spokeMat); sp.scale.set(R, 0.22, 0.22); sp.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0); sp.rotation.z = a; spin.add(sp);
      spin.add(strut(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, -W / 2), new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, W / 2), 0.12, innMat));
    }
    const hubM = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.08, R * 0.08, W + 1.5, 16), lit(0xffd27a)); hubM.rotation.x = Math.PI / 2; spin.add(hubM);
    // chasing running lights
    const NB = 60, bp = new Float32Array(NB * 3), ba = new Float32Array(NB);
    for (let i = 0; i < NB; i++) { const a = i / NB * Math.PI * 2; bp.set([Math.cos(a) * R, Math.sin(a) * R, (i % 2 ? W / 2 : -W / 2)], i * 3); ba[i] = i / NB; }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bg.setAttribute('ang', new THREE.BufferAttribute(ba, 1));
    const bulbs = new THREE.Points(bg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: shared.uT, uPx: { value: Math.min(devicePixelRatio, 2) } },
      vertexShader: `attribute float ang; uniform float uT,uPx; varying float vA;
        void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=4.5*uPx*(90./-mv.z); float m=fract(ang*4.-uT*0.5); vA=0.3+0.7*smoothstep(.0,.25,m)*smoothstep(.5,.25,m); }`,
      fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5); if(d>.5)discard; gl_FragColor=vec4(1.,.9,.7, smoothstep(.5,0.,d)*vA); }`,
    }));
    bulbs.frustumCulled = false; spin.add(bulbs);
    const NG = 18, gond = [];
    for (let i = 0; i < NG; i++) {
      const c = new THREE.Group(), col = WPAL[i % WPAL.length];
      const body = new THREE.Mesh(new THREE.BoxGeometry(R * 0.15, R * 0.11, W * 0.82), lit(col));
      const roof = new THREE.Mesh(new THREE.BoxGeometry(R * 0.17, R * 0.03, W * 0.9), lit(0xffffff)); roof.position.y = R * 0.07;
      c.add(body, roof); grp.add(c); gond.push({ c, a: i / NG * Math.PI * 2, drop: R * 0.1 });
    }
    const legMat = lit(0xb48cff), spread = R * 0.75;
    [-W / 2 - 1.2, W / 2 + 1.2].forEach(z => { [-1, 1].forEach(s => grp.add(strut(new THREE.Vector3(s * spread, 0, z), new THREE.Vector3(0, hubY, 0), 0.7, legMat))); });
    grp.add(strut(new THREE.Vector3(0, hubY, -W / 2 - 1.2), new THREE.Vector3(0, hubY, W / 2 + 1.2), 0.5, legMat));
    const base = new THREE.Mesh(new THREE.BoxGeometry(spread * 2.4, 1.2, W + 4), lit(0x3a2b5c)); base.position.y = 0.6; grp.add(base);
    scene.add(grp);
    return { spin, gond, hubY, R, bulbs, speed: 0.2 };
  })();

  return {
    lookY: 1.6, bloom: 0.62, threshold: 0.6, exposure: 1.05,
    update(t, camera) {
      shared.uT.value = t;
      sky.position.copy(camera.position);
      water.position.x = camera.position.x; water.position.z = camera.position.z;
      water.material.uniforms.uCam.value.copy(camera.position);
      celestial.position.set(camera.position.x, 0, camera.position.z);
      mountains.position.set(camera.position.x, 0, camera.position.z);
      petalGrp.position.set(camera.position.x, 0, camera.position.z);
      islands.forEach(({ grp, y, ph }, i) => {
        grp.position.y = y + Math.sin(t * 0.35 + ph) * 0.5;
        grp.rotation.y = t * 0.02 * (i % 2 ? 1 : -1) + ph;
      });
      ring.rotation.y = t * 0.3; ring2.rotation.x = t * 0.4;
      portalGlow.material.opacity = 0.4 + 0.15 * Math.sin(t * 2.);
      clouds.forEach((c, i) => { c.position.x += 0.004 * (1 + (i % 3)); if (c.position.x > 120) c.position.x = -120; });
      waterfalls.forEach((w, i) => { w.mist.material.opacity = 0.3 + 0.15 * Math.sin(t * 3. + i); });
      birds.forEach(b => {
        const fl = b.fl, lead = ((t * fl.spd + fl.off) % fl.span) - fl.span / 2, x = fl.dir > 0 ? lead : -lead;
        const row = Math.ceil(b.k / 2), side = (b.k % 2 ? 1 : -1);
        b.g.position.set(x - fl.dir * row * 3.2, fl.y + Math.sin(t * 0.6 + b.ph) * 1.5, fl.z + side * row * 2.4);
        b.g.rotation.y = fl.dir > 0 ? 0 : Math.PI;
        const flap = Math.sin(t * 7. + b.ph) * 0.7 + 0.1; b.wl.rotation.z = -flap; b.wr.rotation.z = flap;
      });
      // roller-coaster car: slower over the crest, faster through the dips
      const c = coaster, dt = Math.min(0.05, Math.max(0, t - c.last)); c.last = t;
      c.curve.getPointAt(c.u, _cp); const hf = (_cp.y - c.minY) / (c.maxY - c.minY);
      c.u = (c.u + dt * (0.11 - 0.07 * hf)) % 1;
      c.curve.getPointAt(c.u, _cp); c.curve.getTangentAt(c.u, _ct);
      c.car.position.copy(_cp).y += 0.9; _cm.lookAt(_c0, _ct, _cup); c.car.quaternion.setFromRotationMatrix(_cm);
      c.glow.position.copy(c.car.position);
      c.trail.forEach((s, i) => { let u = c.u - (i + 1) * 0.004; if (u < 0) u += 1; c.curve.getPointAt(u, s.position); s.position.y += 0.9; s.material.opacity = 0.5 * (1 - i / c.trail.length); });
      // Ferris wheel: spin and keep gondolas hanging upright
      wheel.spin.rotation.z = t * wheel.speed;
      const wth = wheel.spin.rotation.z;
      wheel.gond.forEach(g => { const a = g.a + wth; g.c.position.set(Math.cos(a) * wheel.R, wheel.hubY + Math.sin(a) * wheel.R - g.drop, 0); g.c.rotation.z = Math.sin(t * 1.3 + g.a) * 0.08; });
    },
    setLowQuality(low) {
      petalGrp.visible = !low; lanterns.visible = !low;
      auroras.forEach(a => a.visible = !low);
      waterfalls.forEach(w => w.mist.visible = !low);
      flies.geometry.setDrawRange(0, low ? 160 : 500);
      birds.forEach(b => { if (b.fl === flocks[1]) b.g.visible = !low; });
      coaster.glow.visible = !low; coaster.trail.forEach(s => s.visible = !low);
      wheel.bulbs.visible = !low;
    },
  };
}
