import * as THREE from 'three';

/* A bat-signal projected high on the clouds: a glowing searchlight disc with a dark
   bat silhouette, blinking/flickering like a faulty projector. */
function drawBat(g, cx, cy, s) {
  // right-half outline, top-centre → down the right side → bottom-centre point. Mirrored for the left.
  const half = [
    [0.00, -0.18], [0.05, -0.26], [0.13, -0.52], [0.21, -0.28], [0.18, -0.17],  // ear + neck dip
    [0.30, -0.33], [0.48, -0.27], [0.76, -0.46], [1.08, -0.33],                  // shoulder → wing leading edge → tip
    [0.96, -0.07], [0.74, -0.19], [0.80, 0.07], [0.54, -0.07], [0.57, 0.19],     // outer scallops
    [0.35, 0.03], [0.24, 0.23], [0.12, 0.13], [0.00, 0.45],                       // inner wing → bottom point
  ];
  g.beginPath();
  g.moveTo(cx + half[0][0] * s, cy + half[0][1] * s);
  for (const [x, y] of half) g.lineTo(cx + x * s, cy + y * s);
  for (let i = half.length - 1; i >= 0; i--) g.lineTo(cx - half[i][0] * s, cy + half[i][1] * s);
  g.closePath();
  g.fill();
}

export function createBatSignal(scene, GY) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const g = cv.getContext('2d');

  // searchlight disc (the projected light)
  const grad = g.createRadialGradient(256, 236, 20, 256, 236, 254);
  grad.addColorStop(0, 'rgba(232,243,255,0.98)');
  grad.addColorStop(0.45, 'rgba(160,200,255,0.62)');
  grad.addColorStop(1, 'rgba(120,165,255,0)');
  g.fillStyle = grad; g.beginPath(); g.arc(256, 236, 254, 0, 7); g.fill();

  // the bat shadow, with a faint light-blue scatter around its edge
  g.save();
  g.shadowColor = 'rgba(180,215,255,0.9)'; g.shadowBlur = 14;
  g.fillStyle = '#05070e'; drawBat(g, 256, 250, 215);
  g.restore();

  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, toneMapped: false });
  const sprite = new THREE.Sprite(mat);
  const SIZE = 54; sprite.scale.set(SIZE, SIZE, 1);
  const BASE_Y = GY + 80;
  sprite.position.set(-4, BASE_Y, -152);
  sprite.frustumCulled = false;
  scene.add(sprite);
  const DEBUG = location.search.includes('batdebug');     // inspect the shape up close
  const FORCE = location.search.includes('baton');        // force it lit (the blink is time-based)
  if (DEBUG) { sprite.scale.set(16, 16, 1); sprite.position.set(0, GY + 10, -20); mat.opacity = 1; }

  return {
    sprite,
    update(t) {
      if (DEBUG) return;
      // slow on/off (the signal being lit), fast flicker dropouts (the "blinking shadow")
      const lit = Math.max(0, Math.sin(t * 0.26) * 1.4 - 0.15);             // on ~ a few seconds at a time
      const flicker = (Math.sin(t * 22) * Math.sin(t * 6.3) > 0.78) ? 0.3 : 1;
      const buzz = 0.9 + 0.1 * Math.sin(t * 40);
      mat.opacity = FORCE ? 0.9 : Math.min(1, lit) * flicker * buzz * 0.9;
      sprite.position.y = BASE_Y + Math.sin(t * 0.4) * 1.5;               // drifts gently on the clouds
    },
  };
}
