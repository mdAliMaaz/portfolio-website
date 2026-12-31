import * as THREE from 'three';
import { drawMathFit, ML_EQUATIONS } from './mathText.js';

/* Machine-learning equations drifting up through the canyon like glowing smoke. */
export function createEquations(scene, GY) {
  const COLORS = ['#18d8ff', '#ff4aa8', '#ffffff', '#b98bff', '#ffb02e'];
  const sprites = [];
  ML_EQUATIONS.forEach((eq, i) => {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160;
    const g = cv.getContext('2d'), col = COLORS[i % COLORS.length];
    g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 26;
    drawMathFit(g, eq, 512, 82, 86, 960);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false }));
    const w = 11 + (i % 4) * 2.5; sp.scale.set(w, w * 160 / 1024, 1);
    const seed = { x: (((i * 7919) % 100) / 100 - 0.5) * 28, z: -22 - ((i * 104729) % 100) * 1.9, spd: 0.8 + ((i * 31) % 10) / 14, ph: i / ML_EQUATIONS.length };
    sp.userData = seed; scene.add(sp); sprites.push(sp);
  });
  const SPAN = 62;
  return {
    update(t) {
      sprites.forEach(sp => {
        const d = sp.userData, life = ((t * 0.035 * d.spd + d.ph) % 1);              // 0 → 1 over ~30 s
        sp.position.set(d.x + Math.sin(t * 0.3 + d.ph * 20) * 1.4, GY + 6 + life * SPAN, d.z);
        sp.material.opacity = Math.sin(life * Math.PI) * 0.62;
      });
    },
    setLowQuality(low) { sprites.forEach((sp, i) => (sp.visible = !low || i % 2 === 0)); },
  };
}
