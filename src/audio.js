/* Procedural soundscape (no files): rain, city hum, thunder after each lightning flash.
   Off until the visitor presses the sound button (browsers need a gesture anyway). */
export function createAudio() {
  let ctx, master, on = false, noiseBuf;
  function start() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (hp, lp, gain) => {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp;
      const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp;
      const g = ctx.createGain(); g.gain.value = gain;
      s.connect(h); h.connect(l); l.connect(g); g.connect(master); s.start();
    };
    loop(1000, 8000, 0.08);       // rain hiss
    loop(60, 350, 0.06);          // distant traffic rumble
    [[55, 'sawtooth', 0.025], [82.4, 'sine', 0.02]].forEach(([f, type, gain]) => {   // electrical hum
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
      const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 220;
      const g = ctx.createGain(); g.gain.value = gain;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.15; lg.gain.value = gain * 0.5;
      lfo.connect(lg); lg.connect(g.gain); lfo.start();
      o.connect(l); l.connect(g); g.connect(master); o.start();
    });
  }
  return {
    get on() { return on; },
    toggle() {
      if (!ctx) start();
      if (ctx.state === 'suspended') ctx.resume();
      on = !on; master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.35);
      return on;
    },
    thunder(amp = 0.5) {
      if (!on || !ctx) return;
      const t0 = ctx.currentTime + 0.3 + Math.random() * 1.4;     // sound lags the light
      const s = ctx.createBufferSource(); s.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(500, t0); f.frequency.exponentialRampToValueAtTime(70, t0 + 3);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(amp, 0.2) * 1.6, t0 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.2);
      s.connect(f); f.connect(g); g.connect(master); s.start(t0, Math.random()); s.stop(t0 + 3.3);
    },
  };
}
