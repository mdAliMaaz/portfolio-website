import './banner.js';

// Run the WebGL experience only where WebGL2 exists; otherwise show the static layout.
const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
if (hasGL) {
  import('./app.js');
} else {
  document.documentElement.classList.add('nogl');
  document.getElementById('preloader')?.classList.add('done');
}
