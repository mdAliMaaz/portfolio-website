import * as THREE from 'three';

/* Neon fairground on the skyline: a giant Ferris wheel and a big looping
   roller coaster, both self-lit so the bloom pass makes them glow. */
export function createPark(scene, GY) {
  const NEON = [0xff1f6b, 0x18d8ff, 0xff2a3f, 0xb455ff, 0xffb02e];
  const neon = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  const uT = { value: 0 };
  const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

  // a glowing strut between two local points
  const connect = (a, b, r, mat) => {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 7), mat);
    mesh.position.copy(a).addScaledVector(d, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    return mesh;
  };

  /* ---------------- Giant Ferris wheel ---------------- */
  function buildWheel(cx, cz, R, rotY) {
    const grp = new THREE.Group(); grp.position.set(cx, GY, cz); grp.rotation.y = rotY;
    const W = R * 0.16, hubY = R + 4;
    const spin = new THREE.Group(); spin.position.y = hubY; grp.add(spin);

    const rimMat = neon(0x18d8ff), innMat = neon(0xb455ff), spokeMat = neon(0xff1f6b);
    [-W / 2, W / 2].forEach(z => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.8, 8, 90), rimMat); rim.position.z = z; spin.add(rim);
      const inn = new THREE.Mesh(new THREE.TorusGeometry(R * 0.5, 0.5, 8, 60), innMat); inn.position.z = z; spin.add(inn);
    });
    // cross-struts between the two rims
    const NS = 18, sg = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < NS; i++) {
      const a = i / NS * Math.PI * 2;
      const sp = new THREE.Mesh(sg, spokeMat); sp.scale.set(R, 0.24, 0.24);
      sp.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0); sp.rotation.z = a; spin.add(sp);
      const rung = connect(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, -W / 2), new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, W / 2), 0.12, innMat);
      spin.add(rung);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.08, R * 0.08, W + 1.5, 16), neon(0xffb02e));
    hub.rotation.x = Math.PI / 2; spin.add(hub);

    // running lights chasing around the rim (GPU)
    const NB = 60, bp = new Float32Array(NB * 3), ba = new Float32Array(NB);
    for (let i = 0; i < NB; i++) { const a = i / NB * Math.PI * 2; bp.set([Math.cos(a) * R, Math.sin(a) * R, (i % 2 ? W / 2 : -W / 2)], i * 3); ba[i] = i / NB; }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bg.setAttribute('ang', new THREE.BufferAttribute(ba, 1));
    const bulbs = new THREE.Points(bg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT, uPx: { value: Math.min(devicePixelRatio, 2) } },
      vertexShader: `attribute float ang; uniform float uT,uPx; varying float vA;
        void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv;
          gl_PointSize=4.5*uPx*(90./-mv.z); float m=fract(ang*4.-uT*0.5); vA=0.3+0.7*smoothstep(.0,.25,m)*smoothstep(.5,.25,m); }`,
      fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5); if(d>.5)discard; gl_FragColor=vec4(1.,.85,.55, smoothstep(.5,0.,d)*vA); }`,
    }));
    bulbs.frustumCulled = false; spin.add(bulbs);

    // gondolas hang from the rim, staying upright
    const NG = 18, gond = [];
    for (let i = 0; i < NG; i++) {
      const c = new THREE.Group();
      const col = NEON[i % NEON.length];
      const body = new THREE.Mesh(new THREE.BoxGeometry(R * 0.15, R * 0.11, W * 0.82), neon(col));
      const roof = new THREE.Mesh(new THREE.BoxGeometry(R * 0.17, R * 0.03, W * 0.9), neon(0xffffff)); roof.position.y = R * 0.07;
      c.add(body, roof); grp.add(c); gond.push({ c, a: i / NG * Math.PI * 2, drop: R * 0.1 });
    }

    // A-frame legs + axle supports
    const legMat = neon(0x18d8ff), spread = R * 0.75;
    [-W / 2 - 1.2, W / 2 + 1.2].forEach(z => {
      [-1, 1].forEach(s => grp.add(connect(new THREE.Vector3(s * spread, 0, z), new THREE.Vector3(0, hubY, 0), 0.7, legMat)));
    });
    grp.add(connect(new THREE.Vector3(0, hubY, -W / 2 - 1.2), new THREE.Vector3(0, hubY, W / 2 + 1.2), 0.5, legMat));
    // base beam
    const base = new THREE.Mesh(new THREE.BoxGeometry(spread * 2.4, 1.2, W + 4), neon(0x2a1c46)); base.position.y = 0.6; grp.add(base);

    scene.add(grp);
    return { grp, spin, gond, hubY, R, bulbs, speed: 0.22 };
  }

  /* ---------------- Big roller coaster ---------------- */
  function buildCoaster(cx, cz, rotY) {
    const grp = new THREE.Group(); grp.position.set(cx, GY, cz); grp.rotation.y = rotY;
    const P = [
      [-36, 1, 0], [-36, 34, 0], [-29, 37, 1], [-19, 10, 0], [-11, 4, -1],   // lift hill + first drop
      [-6, 7, 0], [1, 11, 0], [9, 17, 1], [14, 27, 1], [8, 34, 0],            // into the vertical loop
      [-2, 31, -1], [-3, 21, 0], [5, 13, 0], [12, 9, 0],                      // close the loop
      [20, 6, 0], [27, 13, 0], [34, 5, 0], [41, 10, 0], [47, 3, 0],           // bunny hills
      [49, 2, -9], [25, 2, -11], [-8, 2, -10], [-34, 2, -5], [-39, 1, -2],    // return run behind
    ].map(p => new THREE.Vector3(...p));
    const curve = new THREE.CatmullRomCurve3(P, true, 'catmullrom', 0.5);
    let minY = 1e9, maxY = -1e9; curve.getPoints(200).forEach(p => { minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); });

    const track = new THREE.Mesh(new THREE.TubeGeometry(curve, 360, 0.42, 6, true), neon(0x18d8ff));
    grp.add(track);
    // a parallel upper rail for a twin-rail look
    const rail2 = new THREE.Mesh(new THREE.TubeGeometry(curve, 360, 0.2, 5, true), neon(0xff1f6b)); rail2.position.y = 1.1; grp.add(rail2);

    // cross-ties + support columns
    const tieMat = neon(0xb455ff), colMat = neon(0x3a2b5c);
    const N = 120;
    for (let i = 0; i < N; i++) {
      const u = i / N, p = curve.getPointAt(u);
      if (i % 3 === 0) { const tie = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.3, 0.25), tieMat); tie.position.copy(p).y += 0.55; grp.add(tie); }
      if (i % 6 === 0 && p.y > 4 && p.z > -4) grp.add(connect(new THREE.Vector3(p.x, 0, p.z), new THREE.Vector3(p.x, p.y, p.z), 0.35, colMat));
    }

    // the car + a light trail
    const car = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 2.2), neon(0xffe08a)); grp.add(car);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffd060, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 })); glow.scale.set(10, 10, 1); grp.add(glow);
    const TR = 10, trail = [];
    for (let i = 0; i < TR; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffb02e, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.scale.setScalar(4); grp.add(s); trail.push(s); }

    scene.add(grp);
    return { grp, curve, car, glow, trail, minY, maxY, u: 0, last: 0 };
  }

  const wheel = buildWheel(-32, -242, 56, 0.1);
  const coaster = buildCoaster(66, -122, -0.34);

  const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), mtx = new THREE.Matrix4();

  return {
    update(t) {
      uT.value = t;
      // Ferris wheel
      wheel.spin.rotation.z = t * wheel.speed;
      const th = wheel.spin.rotation.z;
      wheel.gond.forEach(g => {
        const a = g.a + th;
        g.c.position.set(Math.cos(a) * wheel.R, wheel.hubY + Math.sin(a) * wheel.R - g.drop, 0);
        g.c.rotation.z = Math.sin(t * 1.3 + g.a) * 0.08;   // gentle sway, stays upright
      });
      // coaster car — slower near the top, faster at the bottom
      const dt = Math.min(0.05, Math.max(0, t - coaster.last)); coaster.last = t;
      coaster.curve.getPointAt(coaster.u, tmpP);
      const hf = (tmpP.y - coaster.minY) / (coaster.maxY - coaster.minY);
      coaster.u = (coaster.u + dt * (0.11 - 0.07 * hf)) % 1;
      coaster.curve.getPointAt(coaster.u, tmpP);
      coaster.curve.getTangentAt(coaster.u, tmpT);
      coaster.car.position.copy(tmpP).y += 0.9;
      mtx.lookAt(new THREE.Vector3(), tmpT, up); coaster.car.quaternion.setFromRotationMatrix(mtx);
      coaster.glow.position.copy(coaster.car.position);
      coaster.trail.forEach((s, i) => {
        let u = coaster.u - (i + 1) * 0.004; if (u < 0) u += 1;
        coaster.curve.getPointAt(u, s.position); s.position.y += 0.9;
        s.material.opacity = 0.5 * (1 - i / coaster.trail.length);
      });
    },
    setLowQuality(low) {
      wheel.bulbs.visible = !low;
      coaster.glow.visible = !low; coaster.trail.forEach(s => s.visible = !low);
    },
  };
}
