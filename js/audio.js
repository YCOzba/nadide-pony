/* Sesler koddan üretilir (WebAudio) — dosya yok. İlk dokunuştan önce ses çalmaz. */
const A = {};
  const VOL = 0.55;
  let ctx = null, master = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('np-muted') === '1'; } catch (e) {}

  A.isMuted = () => muted;

  A.unlock = function () {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : VOL;
        master.connect(ctx.destination);
        const len = ctx.sampleRate * 2;
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) {}
  };

  A.setMuted = function (m) {
    muted = m;
    try { localStorage.setItem('np-muted', m ? '1' : '0'); } catch (e) {}
    if (master) master.gain.setTargetAtTime(m ? 0 : VOL, ctx.currentTime, 0.02);
  };

  function env(g, t, attack, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  }

  function tone(o) {
    const t = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + (o.sweep || o.dur));
    const g = ctx.createGain();
    env(g, t, o.attack || 0.005, o.gain || 0.3, o.dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + (o.attack || 0.005) + o.dur + 0.05);
  }

  function noise(o) {
    const t = ctx.currentTime + (o.delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = o.filter || 'lowpass';
    flt.frequency.setValueAtTime(o.f0 || 1000, t);
    if (o.f1) flt.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    flt.Q.value = o.q || 0.7;
    const g = ctx.createGain();
    env(g, t, o.attack || 0.005, o.gain || 0.3, o.dur);
    src.connect(flt).connect(g).connect(master);
    src.start(t, Math.random() * 1.5);
    src.stop(t + (o.attack || 0.005) + o.dur + 0.1);
  }

  const SFX = {
    pop() {
      tone({ f0: 280, f1: 950, sweep: 0.08, dur: 0.14, gain: 0.45 });
      tone({ type: 'triangle', f0: 620, f1: 1500, sweep: 0.06, dur: 0.1, gain: 0.15, delay: 0.01 });
    },
    rattle() {
      for (let i = 0; i < 6; i++)
        noise({ filter: 'bandpass', f0: 1600 + Math.random() * 1400, q: 3, dur: 0.05, gain: 0.4, delay: i * 0.12 + Math.random() * 0.03 });
    },
    boing() {
      tone({ f0: 170, f1: 560, sweep: 0.28, dur: 0.34, gain: 0.3 });
    },
    fuse(d) {
      d = d || 1;
      noise({ filter: 'highpass', f0: 4200, dur: d, gain: 0.07, attack: 0.05 });
      for (let i = 0; i < 24; i++)
        noise({ filter: 'bandpass', f0: 2600 + Math.random() * 4500, q: 2, dur: 0.015, gain: 0.08 + Math.random() * 0.22, delay: Math.random() * d });
    },
    poof() {
      noise({ filter: 'lowpass', f0: 3200, f1: 160, dur: 1.6, gain: 0.9, attack: 0.01 });
      tone({ f0: 150, f1: 40, dur: 0.6, gain: 0.6 });
      SFX.sparkle(0.35);
    },
    sparkle(delay) {
      const notes = [1318.5, 1568, 1975.5, 2349.3, 2637];
      for (let i = 0; i < 5; i++)
        tone({ type: 'triangle', f0: notes[(Math.random() * notes.length) | 0], dur: 0.35, gain: 0.11, delay: (delay || 0) + i * 0.07 });
    },
    tap() {
      noise({ filter: 'bandpass', f0: 900, q: 2, dur: 0.06, gain: 0.35 });
      tone({ f0: 220, f1: 120, dur: 0.08, gain: 0.15 });
    },
    snap() {
      tone({ type: 'square', f0: 2400, f1: 1200, sweep: 0.02, dur: 0.03, gain: 0.12 });
      noise({ filter: 'highpass', f0: 3000, dur: 0.035, gain: 0.35 });
    },
    click() {
      tone({ type: 'triangle', f0: 880, dur: 0.06, gain: 0.25 });
      tone({ type: 'triangle', f0: 1320, dur: 0.12, gain: 0.2, delay: 0.06 });
      noise({ filter: 'bandpass', f0: 2000, q: 3, dur: 0.03, gain: 0.3 });
      SFX.sparkle(0.12);
    },
    brush() {
      noise({ filter: 'bandpass', f0: 1200, f1: 3200, q: 0.9, dur: 0.28, gain: 0.22, attack: 0.05 });
    },
    sticker() {
      noise({ filter: 'highpass', f0: 1800, f1: 5000, dur: 0.18, gain: 0.2, attack: 0.03 });
      tone({ type: 'sine', f0: 660, f1: 990, sweep: 0.1, dur: 0.14, gain: 0.18, delay: 0.15 });
      SFX.sparkle(0.2);
    },
    page() {
      noise({ filter: 'bandpass', f0: 2500, q: 1.5, dur: 0.12, gain: 0.12, attack: 0.02 });
    },
    hoof() {
      tone({ type: 'sine', f0: 520, f1: 300, sweep: 0.05, dur: 0.06, gain: 0.12 });
      tone({ type: 'sine', f0: 600, f1: 340, sweep: 0.05, dur: 0.06, gain: 0.1, delay: 0.07 });
    },
    giggle() {
      [880, 1046.5, 988, 1174.7].forEach((n, i) => tone({ type: 'triangle', f0: n, f1: n * 1.04, dur: 0.07, gain: 0.12, delay: i * 0.07 }));
    },
    magic() {
      [523.3, 659.3, 784, 1046.5, 1318.5, 1568, 2093].forEach((n, i) => tone({ type: 'triangle', f0: n, dur: 0.5, gain: 0.1, delay: i * 0.08 }));
      noise({ filter: 'highpass', f0: 5000, dur: 1.2, gain: 0.05, attack: 0.3 });
    },
    party() {
      [523.3, 659.3, 784, 1046.5].forEach((n, i) => tone({ type: 'triangle', f0: n, dur: 0.9, gain: 0.12, delay: i * 0.12 }));
      [784, 1046.5, 1318.5].forEach((n) => tone({ type: 'sine', f0: n, dur: 1.4, gain: 0.08, delay: 0.55 }));
      for (let i = 0; i < 10; i++) noise({ filter: 'bandpass', f0: 2500 + Math.random() * 3000, q: 4, dur: 0.03, gain: 0.15, delay: 0.1 + Math.random() * 0.8 });
    },
    shutter() {
      noise({ filter: 'bandpass', f0: 3000, q: 1, dur: 0.04, gain: 0.4 });
      noise({ filter: 'bandpass', f0: 1800, q: 1, dur: 0.05, gain: 0.3, delay: 0.09 });
    },
    whoosh() {
      noise({ filter: 'bandpass', f0: 300, f1: 1400, q: 1.2, dur: 0.55, gain: 0.25, attack: 0.15 });
    },
    chime() {
      [1046.5, 1318.5, 1568, 2093].forEach((n, i) => tone({ type: 'triangle', f0: n, dur: 0.6, gain: 0.12, delay: i * 0.09 }));
    }
  };

  A.play = function (name, arg) {
    if (!ctx || muted || !SFX[name]) return;
    try { SFX[name](arg); } catch (e) {}
  };
export const audio = A;
