/* Küçük animasyon yardımcıları (requestAnimationFrame döngüsünden güncellenir). */
export const ease = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outElastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1)
};

const active = new Set();

/* tween(ms, (e, t) => {...}, easing) → Promise */
export function tween(dur, fn, easing = ease.inOut) {
  return new Promise((resolve) => {
    active.add({ t0: performance.now(), dur: Math.max(1, dur), fn, easing, resolve });
  });
}

export function updateTweens(now) {
  for (const tw of active) {
    let t = (now - tw.t0) / tw.dur;
    if (t >= 1) t = 1;
    if (t < 0) t = 0;
    tw.fn(tw.easing(t), t);
    if (t >= 1) { active.delete(tw); tw.resolve(); }
  }
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const lerp = (a, b, t) => a + (b - a) * t;
