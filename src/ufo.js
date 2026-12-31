import * as THREE from 'three';

/* A little flying saucer hovering over the canyon. Grab it with the mouse/finger and fling it around;
   it keeps its momentum, then drifts back to its home spot after a few idle seconds.
   Its position lives in camera space, so it stays on screen as the camera travels between scenes. */
export function createUFO(scene, GY) {
  const DEPTH = 24, SCALE = 0.55, HOME = new THREE.Vector2(0.3, 0.36);       // home in NDC
  const ufo = new THREE.Group(), body = new THREE.Group(); ufo.add(body);

  const hull = new THREE.Mesh(
    new THREE.LatheGeometry([[0.001, -0.6], [1, -0.62], [2.2, -0.42], [3.4, -0.08], [3.55, 0.04], [3.2, 0.28], [1.9, 0.45], [1.5, 0.5]].map(([r, y]) => new THREE.Vector2(r, y)), 48),
    new THREE.MeshStandardMaterial({ color: 0x8a93aa, metalness: 0.55, roughness: 0.32, emissive: 0x10152a }));
  body.add(hull);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.07, 8, 64), new THREE.MeshBasicMaterial({ color: 0xff2a8a, toneMapped: false }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.04; body.add(rim);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x66ffe8, emissive: 0x0a7a70, transparent: true, opacity: 0.5, roughness: 0.1, metalness: 0.2 }));
  dome.position.y = 0.5; body.add(dome);
  // tiny pilot
  const alien = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicMaterial({ color: 0x57ff9a, toneMapped: false }));
  alien.scale.set(0.9, 1.15, 0.9); alien.position.set(0, 1.05, 0); body.add(alien);
  [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0x000000 })); e.scale.set(1.3, 0.7, 0.5); e.position.set(s * 0.17, 1.1, 0.34); e.rotation.z = -s * 0.4; body.add(e); });

  // under-lights
  const ring = new THREE.Group(); body.add(ring);
  const lights = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    m.position.set(Math.cos(a) * 2.6, -0.52, Math.sin(a) * 2.6); ring.add(m); lights.push(m);
  }
  // tractor beam
  const beamU = { uI: { value: 0.3 } };
  const bg = new THREE.CylinderGeometry(1.4, 3.6, 20, 32, 1, true); bg.translate(0, -10.6, 0);
  const beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: beamU,
    vertexShader: 'varying float vY; void main(){ vY=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uI; varying float vY; void main(){ gl_FragColor=vec4(.45,1.,.8, pow(vY,1.4)*.22*uI); }',
  }));
  body.add(beam);
  const glow = new THREE.PointLight(0x7fffd4, 40, 34, 1.4); glow.position.y = -1.5; body.add(glow);

  ufo.scale.setScalar(SCALE); scene.add(ufo);

  /* state in camera space (x,y in world units at DEPTH) */
  const pos = new THREE.Vector2(), vel = new THREE.Vector2(), want = new THREE.Vector2();
  let dragging = false, idle = 0, init = false, lastT = 0, grab = new THREE.Vector2(), abduct = 0;
  const tmp = new THREE.Vector3(), cam = { halfW: 20, halfH: 12 };
  const clampX = x => Math.max(-13.5, Math.min(13.5, x));
  const fromNDC = (nx, ny) => want.set(clampX(nx * cam.halfW), ny * cam.halfH);

  return {
    group: ufo,
    /** is the pointer (client px) on the saucer? */
    hitTest(cx, cy, camera) {
      ufo.getWorldPosition(tmp); tmp.project(camera);
      const sx = (tmp.x * 0.5 + 0.5) * innerWidth, sy = (-tmp.y * 0.5 + 0.5) * innerHeight;
      const rPx = (3.6 * SCALE / cam.halfW) * (innerWidth / 2) + 16;
      return Math.hypot(cx - sx, (cy - sy) * 1.35) < rPx;
    },
    dragStart(cx, cy) {
      dragging = true; idle = 0;
      const nx = (cx / innerWidth) * 2 - 1, ny = -(cy / innerHeight) * 2 + 1;
      grab.set(pos.x - nx * cam.halfW, pos.y - ny * cam.halfH);              // keep the spot you grabbed
    },
    dragMove(cx, cy) {
      const nx = (cx / innerWidth) * 2 - 1, ny = -(cy / innerHeight) * 2 + 1;
      want.set(clampX(nx * cam.halfW + grab.x), ny * cam.halfH + grab.y);
    },
    dragEnd() { dragging = false; idle = 0; },
    get dragging() { return dragging; },
    setAbduct(v) { abduct = v; },                              // 0..1, set by the world when it's lifting the TV

    update(t, camera) {
      const dt = Math.min(Math.max(t - lastT, 0), 0.05); lastT = t;
      cam.halfH = DEPTH * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); cam.halfW = cam.halfH * camera.aspect;
      if (!init) { pos.set(HOME.x * cam.halfW, HOME.y * cam.halfH); init = true; }

      if (dragging) {
        const px = pos.x, py = pos.y;
        pos.x += (want.x - pos.x) * (1 - Math.pow(0.0008, dt)); pos.y += (want.y - pos.y) * (1 - Math.pow(0.0008, dt));
        vel.set((pos.x - px) / Math.max(dt, 1e-3), (pos.y - py) / Math.max(dt, 1e-3)).multiplyScalar(0.6);
      } else {
        pos.x += vel.x * dt; pos.y += vel.y * dt; vel.multiplyScalar(Math.pow(0.18, dt));       // coast
        if (Math.abs(pos.x) > 13.5) { pos.x = clampX(pos.x); vel.x *= -0.5; }
        idle += dt;
        if (idle > 5) {                                                                           // drift home
          const hx = HOME.x * cam.halfW, hy = HOME.y * cam.halfH, k = 1 - Math.pow(0.35, dt);
          pos.x += (hx - pos.x) * k; pos.y += (hy - pos.y) * k;
        }
      }
      const bob = dragging ? 0 : 1;
      const lx = pos.x + Math.sin(t * 0.7) * 0.5 * bob, ly = pos.y + Math.sin(t * 1.3) * 0.35 * bob + Math.cos(t * 0.5) * 0.3 * bob;

      // camera space → world
      camera.updateMatrixWorld();
      tmp.set(lx, ly, -DEPTH).applyMatrix4(camera.matrixWorld);
      if (tmp.y < GY + 4) { tmp.y = GY + 4; }
      ufo.position.copy(tmp);

      // life: tilt into motion, spin the light ring, pulse the beam while held
      const sp = Math.min(vel.length() / 25, 1);
      body.rotation.z += ((-vel.x * 0.02) - body.rotation.z) * 0.15 + Math.sin(t * 1.1) * 0.0015;
      body.rotation.x += ((vel.y * 0.015) - body.rotation.x) * 0.15;
      ring.rotation.y = t * (dragging || abduct > 0.1 ? 5 : 1.4);
      lights.forEach((m, i) => m.material.color.setHSL(((t * 0.25 + i / 10) % 1), 1, dragging || abduct > 0.1 ? 0.65 : 0.55));
      rim.material.color.setHSL((t * 0.1 + 0.9) % 1, 1, 0.55);
      const beamTarget = Math.max(abduct * 2.2, dragging ? 1.7 : 0.35 + sp * 0.5);
      beamU.uI.value += (beamTarget - beamU.uI.value) * 0.12;
      glow.intensity = (dragging || abduct > 0.1 ? 80 : 40) * (0.85 + 0.15 * Math.sin(t * 9));
    },
  };
}
