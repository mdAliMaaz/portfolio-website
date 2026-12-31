import * as THREE from 'three';

/* A smashed CRT television lying in the rain: glitching cracked screen,
   dangling antenna, sparking cable, flickering light spill on the wet street. */

const SCREEN_FRAG = /* glsl */`
  uniform float uT, uPoke, uMsg; uniform sampler2D uTex, uTex2; varying vec2 vUv;
  float h11(float n){ return fract(sin(n*91.345)*47453.5453); }
  float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
  vec3 bars(vec2 q){
    float i = floor(clamp(q.x,0.,.999)*7.);
    vec3 c = i<.5? vec3(.85) : i<1.5? vec3(.85,.85,0.) : i<2.5? vec3(0.,.85,.85) : i<3.5? vec3(0.,.85,0.)
           : i<4.5? vec3(.85,0.,.85) : i<5.5? vec3(.85,0.,0.) : vec3(0.,0.,.85);
    return q.y < .3 ? vec3(q.x) * .8 : c;
  }
  void main(){
    vec2 uv = vUv*2.-1.; uv *= 1.+.07*dot(uv,uv); uv = uv*.5+.5;
    if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.){ gl_FragColor=vec4(0.,0.,0.,1.); return; }
    float t = uT;
    float row = floor(uv.y*42.);
    float tear = step(.93 - uPoke*.5, h11(row+floor(t*7.))) * (h11(row+t)-.5)*(.18 + uPoke*.4);
    float roll = fract(uv.y*.8 - t*.33);
    float band = smoothstep(0.,.04,roll)*smoothstep(.14,.05,roll);
    tear += band*.03*sin(uv.y*90.+t*20.);
    vec2 u = uv + vec2(tear,0.);
    vec3 col = vec3(bars(u+vec2(.014,0.)).r, bars(u).g, bars(u-vec2(.014,0.)).b);
    float dead = step(.78, h21(floor(u*vec2(6.,5.)) + floor(t*.6)));
    float noise = h21(u*vec2(320.,240.) + floor(t*30.));
    float burst = max(step(.9, h11(floor(t*2.7))), uPoke);
    col = mix(col, vec3(noise), clamp(.18 + dead*.8 + band*.45 + burst, 0., 1.) * (1. - uMsg*.85));
    // "NO SIGNAL" blinks in and out
    vec4 tx = texture2D(uTex, u);
    float show = step(.45, fract(t*.42)) * (1.-burst);
    col = mix(col, tx.rgb*1.6, tx.a*show*(1.-uMsg));
    vec4 tm = texture2D(uTex2, u);
    col = mix(col, tm.rgb*1.8 + vec3(.0,.05,.08), tm.a*uMsg);
    // shattered glass
    vec2 p0 = vec2(.64,.4);
    float d = 1e3;
    for(int i=0;i<7;i++){ float a = float(i)*.9+.35+h11(float(i))*.5; d = min(d, seg(uv,p0,p0+vec2(cos(a),sin(a))*(.25+h11(float(i)+3.)*.5))); }
    d = min(d, seg(uv, p0+vec2(.18,.12), p0+vec2(.3,.02)));
    float crack = smoothstep(.007,.0,d);
    col *= 1. - smoothstep(.16,.0,length(uv-p0))*.55;
    col += vec3(.9,.97,1.)*crack*.85;
    col *= .78+.22*sin(uv.y*760.);
    col *= .7+.3*h11(floor(t*28.));
    col *= 1. - step(.955, h11(floor(t*5.+3.)))*.92;
    col *= smoothstep(0.,.07,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
    gl_FragColor = vec4(col*1.5,1.);
  }`;

export function createBrokenTV(scene, groundY) {
  const g = new THREE.Group();
  const plastic = new THREE.MeshStandardMaterial({ color: 0x23232d, roughness: 0.55, metalness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.8 });
  const box = (w, h, d, x, y, z, m = plastic) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };

  box(3.4, 2.4, 2.2, 0, 1.45, 0);                    // body
  box(2.6, 1.9, 1.7, 0, 1.45, -1.9);                 // CRT bulge
  box(1.5, 1.2, 1.2, 0, 1.45, -3.1, dark);           // tube neck
  [[-1.4, -.8], [1.4, -.8], [-1.4, .8], [1.4, .8]].forEach(([x, z]) => box(.4, .25, .4, x, .12, z * 1.0, dark));
  box(2.6, .08, 1.8, 0, 2.69, -.1, dark);            // top vent plate
  for (let i = 0; i < 5; i++) box(.9, .05, .06, 1.3, .55 + i * .14, 1.11, dark);   // speaker slits

  // screen
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384;
  const c = cv.getContext('2d');
  c.textAlign = 'center'; c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 10;
  c.font = '700 74px system-ui, sans-serif'; c.fillText('NO SIGNAL', 256, 200);
  c.font = '500 24px ui-monospace, monospace'; c.shadowBlur = 0;
  c.fillText('ERR 404 · MEANING NOT FOUND', 256, 250);
  const tex = new THREE.CanvasTexture(cv);
  const cv2 = document.createElement('canvas'); cv2.width = 512; cv2.height = 384;
  const c2 = cv2.getContext('2d'); c2.textAlign = 'center'; c2.fillStyle = '#7dffb5'; c2.shadowColor = '#3dff8a'; c2.shadowBlur = 14;
  c2.font = '700 64px system-ui, sans-serif'; c2.fillText('HELLO, WORLD.', 256, 190);
  c2.font = '500 22px ui-monospace, monospace'; c2.shadowBlur = 0; c2.fillText('signal acquired · let\u2019s talk \u2193', 256, 240);
  const tex2 = new THREE.CanvasTexture(cv2);
  const screenMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uPoke: { value: 0 }, uMsg: { value: 0 }, uTex: { value: tex }, uTex2: { value: tex2 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: SCREEN_FRAG,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.75), screenMat);
  screen.position.set(-.45, 1.55, 1.115); g.add(screen);
  box(2.5, 1.95, .1, -.45, 1.55, 1.05, dark);        // recessed bezel

  // knobs + status LED
  [1.95, 1.4].forEach(y => { const k = new THREE.Mesh(new THREE.CylinderGeometry(.2, .22, .14, 20), plastic); k.rotation.x = Math.PI / 2; k.position.set(1.3, y, 1.17); g.add(k); });
  const led = new THREE.Mesh(new THREE.SphereGeometry(.06, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff1f3f, toneMapped: false }));
  led.position.set(1.3, .95 + .5, 1.12); led.position.y = 2.35; g.add(led);

  // antenna: one rod standing, one snapped and dangling
  const rod = (len, x, y, z, rz) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, len, 6), new THREE.MeshStandardMaterial({ color: 0x9aa0b0, metalness: .9, roughness: .3 })); r.position.set(x, y, z); r.rotation.z = rz; g.add(r); return r; };
  const dish = new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), dark); dish.position.set(0, 2.73, -.1); g.add(dish);
  rod(2.4, -.55, 3.75, -.1, .45);
  rod(1.1, .38, 3.2, -.1, -.5); rod(.9, .9, 2.85, -.1, -1.9);

  // cable with a live end
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(1.7, 1, -1), new THREE.Vector3(2.7, .35, .1), new THREE.Vector3(3.3, .04, 1.5), new THREE.Vector3(2.5, .05, 2.8)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, .06, 6), dark));
  const tip = curve.getPoint(1);

  // sparks
  const SN = 70, sp = new Float32Array(SN * 3), sd = new Float32Array(SN * 4);
  for (let i = 0; i < SN; i++) { sp.set([tip.x, tip.y, tip.z], i * 3); sd.set([Math.random(), (Math.random() - .5) * 2.4, 1 + Math.random() * 2.2, (Math.random() - .5) * 2.4], i * 4); }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('d', new THREE.BufferAttribute(sd, 4));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uPx: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `attribute vec4 d; uniform float uT,uPx; varying float vA;
      float h(float n){ return fract(sin(n*91.345)*47453.5453); }
      void main(){ float life=fract(uT*(.9+d.x*.8)+d.x*7.); float burst=step(.45,h(floor(uT*1.7+d.x*3.)*.37+floor(d.x*5.)));
        vec3 p = position + vec3(d.y,d.z,d.w)*life*.9; p.y -= 3.2*life*life; p.y=max(p.y,.03);
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(1.6+d.x*2.)*uPx*(20./-mv.z);
        vA=(1.-life)*burst; }`,
    fragmentShader: 'varying float vA; void main(){ float r=length(gl_PointCoord-.5); if(r>.5) discard; gl_FragColor=vec4(mix(vec3(1.,.5,.1),vec3(1.,.95,.8),smoothstep(.3,0.,r))*2.,vA); }',
  });
  const sparks = new THREE.Points(sg, sparkMat); sparks.frustumCulled = false; g.add(sparks);

  // light spill: real lights + a glow decal on the street
  const glowCv = document.createElement('canvas'); glowCv.width = glowCv.height = 128;
  const gc = glowCv.getContext('2d'), gr = gc.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  gc.fillStyle = gr; gc.fillRect(0, 0, 128, 128);
  const decalMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowCv), color: 0x18d8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5 });
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(11, 8), decalMat);
  decal.rotation.x = -Math.PI / 2; decal.position.set(-.45, .03, 3.6); g.add(decal);
  const key = new THREE.PointLight(0x18d8ff, 30, 22, 1.6); key.position.set(-.45, 1.8, 3.2); g.add(key);
  const rim = new THREE.PointLight(0xff1f6b, 22, 20, 1.6); rim.position.set(2.5, 2.5, -2.5); g.add(rim);
  scene.add(new THREE.HemisphereLight(0x6a4a9a, 0x120a1c, 0.7));

  g.scale.setScalar(2.6);
  g.position.set(11, groundY, -15);
  g.rotation.set(0, -0.55, 0.09);
  scene.add(g);

  let pokeAt = -1e9;
  return {
    group: g,
    poke() { pokeAt = performance.now() / 1000; },
    update(t) {
      const e = performance.now() / 1000 - pokeAt;
      screenMat.uniforms.uPoke.value = e < 0.7 ? 1 - e / 0.7 : 0;
      screenMat.uniforms.uMsg.value = e > 0.45 && e < 4 ? 1 : 0;
      screenMat.uniforms.uT.value = t; sparkMat.uniforms.uT.value = t;
      const f = 0.7 + 0.3 * Math.sin(t * 31) * Math.sin(t * 13.7);
      const out = Math.sin(t * 5 + 3) > 0.93 ? 0.15 : 1;
      key.intensity = 30 * f * out; decalMat.opacity = 0.5 * f * out;
      led.visible = Math.sin(t * 4) > -0.2;
    },
  };
}
