import * as THREE from 'three';

/* Police cruisers patrolling the wet street: flashing red/blue light bars,
   head/tail lights and a coloured reflection pulsing on the road. */
export function createPolice(scene, GY) {
  const body = new THREE.MeshStandardMaterial({ color: 0x0c1222, metalness: 0.5, roughness: 0.35, emissive: 0x0a0e1a });
  const panel = new THREE.MeshStandardMaterial({ color: 0x2a2f3b, metalness: 0.4, roughness: 0.45, emissive: 0x15171f });
  const glass = new THREE.MeshStandardMaterial({ color: 0x05070c, metalness: 0.7, roughness: 0.12 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x050509, roughness: 0.85 });
  const emit = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });

  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const gg = cv.getContext('2d'), gr = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  gg.fillStyle = gr; gg.fillRect(0, 0, 128, 128);
  const glow = new THREE.CanvasTexture(cv);
  const halo = c => new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));

  function build() {
    const g = new THREE.Group();
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    add(new THREE.BoxGeometry(2.2, 0.85, 5), body, 0, 0.7, 0);                 // chassis
    add(new THREE.BoxGeometry(2.24, 0.5, 2.3), panel, 0, 0.62, 0.1);          // two-tone door panel
    add(new THREE.BoxGeometry(2.0, 0.78, 2.5), body, 0, 1.3, -0.25);          // cabin
    add(new THREE.BoxGeometry(2.03, 0.58, 2.3), glass, 0, 1.36, -0.25);       // windows
    const wg = new THREE.CylinderGeometry(0.45, 0.45, 0.32, 14);
    [[-1.02, -1.55], [1.02, -1.55], [-1.02, 1.55], [1.02, 1.55]].forEach(([x, z]) => { const w = add(wg, tyre, x, 0.42, z); w.rotation.z = Math.PI / 2; });
    const barL = add(new THREE.BoxGeometry(0.85, 0.22, 0.5), emit(0xff0022), -0.5, 1.84, -0.1);   // light bar halves
    const barR = add(new THREE.BoxGeometry(0.85, 0.22, 0.5), emit(0x1838ff), 0.5, 1.84, -0.1);
    const heads = [-0.72, 0.72].map(x => add(new THREE.BoxGeometry(0.36, 0.22, 0.08), emit(0x0a0a0a), x, 0.72, -2.52));  // front (away from camera)
    const tails = [-0.72, 0.72].map(x => add(new THREE.BoxGeometry(0.36, 0.2, 0.08), emit(0xff0012), x, 0.72, 2.52));    // rear (toward camera)
    const haloL = halo(0xff0022); haloL.scale.set(3.4, 3.4, 1); haloL.position.set(-0.5, 2.0, -0.1); g.add(haloL);
    const haloR = halo(0x1838ff); haloR.scale.set(3.4, 3.4, 1); haloR.position.set(0.5, 2.0, -0.1); g.add(haloR);
    const refl = add(new THREE.PlaneGeometry(7, 11), new THREE.MeshBasicMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.4 }), 0, 0.03, 0);
    refl.rotation.x = -Math.PI / 2;
    const light = new THREE.PointLight(0xff0033, 12, 20, 1.6); light.position.set(0, 2.1, -0.1); g.add(light);
    g.scale.setScalar(0.92);
    scene.add(g);
    return { g, barL, barR, haloL, haloR, heads, tails, refl, light };
  }

  // lane x, start offset along the loop, speed; one cruiser drives toward the camera (approach:true)
  const defs = [
    { x: -5.2, off: 0, speed: 20, approach: false },
    { x: 5.0, off: 150, speed: 16, approach: false },
    { x: 0.6, off: 300, speed: 24, approach: true },
  ];
  const LOOP = 380, NEAR = 42, FAR = NEAR - LOOP;
  const cars = defs.map(d => Object.assign(build(), d));

  return {
    update(t) {
      cars.forEach((c, i) => {
        const p = (t * c.speed + c.off) % LOOP;                 // 0..LOOP along the avenue
        const z = c.approach ? FAR + p : NEAR - p;
        c.g.position.set(c.x, GY, z);
        c.g.rotation.y = c.approach ? Math.PI : 0;              // face the way it drives
        c.heads.forEach(h => h.material.color.setRGB(c.approach ? 2.4 : 0.03, c.approach ? 2.3 : 0.03, c.approach ? 2.0 : 0.04));

        // flashing: red / blue alternate with a fast strobe, offset per car
        const beat = Math.floor(t * 5 + i) % 2;
        const strobe = Math.sin(t * 48 + i) > -0.1 ? 1 : 0.15;
        const onL = beat === 0 ? strobe : 0.06, onR = beat === 1 ? strobe : 0.06;
        c.barL.material.color.setRGB(2.6 * onL, 0.0, 0.3 * onL);
        c.barR.material.color.setRGB(0.1 * onR, 0.22 * onR, 2.8 * onR);
        c.haloL.material.opacity = 0.9 * onL; c.haloR.material.opacity = 0.9 * onR;
        c.refl.material.opacity = 0.25 + 0.5 * Math.max(onL, onR);
        c.refl.material.color.setRGB(onL > onR ? 1 : 0.1, 0.05, onR > onL ? 1 : 0.1);
        c.light.color.setRGB(onL > onR ? 1 : 0.1, 0.03, onR > onL ? 1 : 0.1);
        c.light.intensity = 8 + 10 * Math.max(onL, onR);
      });
    },
    setLowQuality(low) {
      cars.forEach((c, i) => { c.light.visible = !low; c.refl.visible = !low; c.g.visible = !low || i < 2; });
    },
  };
}
