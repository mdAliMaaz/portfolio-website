/* A live "observability" readout pinned to the right edge: FPS sparkline, scene,
   signal/noise ratio, entropy, uplink status. Decorative, but it reads real frame data.
   Toggle with the key `t` or the button it creates. Hidden on small screens. */
export function createTelemetry() {
  const el = document.createElement('aside');
  el.className = 'telem';
  el.innerHTML = `
    <div class="telem-h"><i class="dot"></i>SYSTEM · LIVE</div>
    <div class="telem-row"><label>scene</label><b id="t-scene">—</b></div>
    <div class="telem-metric"><div class="telem-row"><label>fps</label><b id="t-fps">60</b></div><canvas id="t-spark" width="152" height="30"></canvas></div>
    <div class="telem-row"><label>signal / noise</label><b id="t-snr">—</b></div>
    <div class="telem-bar"><i id="t-snrbar"></i></div>
    <div class="telem-row"><label>entropy</label><b id="t-ent">—</b></div>
    <div class="telem-row"><label>particles</label><b id="t-part">60.0k</b></div>
    <div class="telem-row"><label>uplink</label><b class="ok" id="t-up">● stable</b></div>`;
  document.body.appendChild(el);

  const btn = document.createElement('button');
  btn.className = 'telem-toggle'; btn.setAttribute('aria-label', 'Toggle telemetry'); btn.innerHTML = '<i></i>';
  document.body.appendChild(btn);

  let shown = innerWidth > 980;
  const apply = () => { el.classList.toggle('on', shown); btn.classList.toggle('on', shown); };
  apply();
  btn.addEventListener('click', () => { shown = !shown; apply(); });
  addEventListener('keydown', e => { if ((e.key === 't' || e.key === 'T') && document.activeElement?.tagName !== 'INPUT') { shown = !shown; apply(); } });

  const g = el.querySelector('#t-spark').getContext('2d');
  const W = 152, H = 30, hist = new Array(W).fill(60);
  const $ = id => el.querySelector(id);
  let acc = 0, snr = 42, ent = 1.6;

  function drawSpark() {
    g.clearRect(0, 0, W, H);
    const grad = g.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#ff2a6b'); grad.addColorStop(1, '#18d8ff');
    g.strokeStyle = grad; g.lineWidth = 1.5; g.beginPath();
    for (let i = 0; i < W; i++) { const y = H - Math.min(hist[i], 75) / 75 * H; i ? g.lineTo(i, y) : g.moveTo(i, y); }
    g.stroke();
    g.globalAlpha = 0.12; g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fillStyle = grad; g.fill(); g.globalAlpha = 1;
  }

  return {
    update(dt, info) {
      if (!shown) return;
      acc += dt;
      const fps = dt > 0 ? 1 / dt : 60;
      hist.push(fps); hist.shift();
      if (acc > 0.18) {                                     // refresh text a few times a second
        acc = 0;
        const avg = hist.slice(-20).reduce((a, b) => a + b, 0) / 20;
        $('#t-fps').textContent = Math.round(avg);
        $('#t-fps').className = avg > 50 ? 'ok' : avg > 30 ? 'warn' : 'err';
        snr += (info.snrTarget - snr) * 0.2; $('#t-snr').textContent = snr.toFixed(1) + ' dB';
        $('#t-snrbar').style.width = Math.max(4, Math.min(100, (snr + 10) * 1.3)) + '%';
        ent += (info.entTarget - ent) * 0.2; $('#t-ent').textContent = ent.toFixed(3) + ' bits';
        $('#t-scene').textContent = info.scene;
        drawSpark();
      }
    },
  };
}
