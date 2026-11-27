/* Konfeti yağmuru (tam ekran 2D canvas). İlk pony canlanınca. */
const COLORS = ['#ff8fc4', '#ffd36b', '#c9a7ff', '#ffffff', '#f2a9c4', '#e0518b', '#f1d394'];

export function runConfetti(canvas, { reduced = false, ms = 5200 } = {}) {
  const ctx = canvas.getContext('2d');
  const W = (canvas.width = window.innerWidth), H = (canvas.height = window.innerHeight);
  canvas.style.display = 'block';
  const n = reduced ? 50 : Math.min(220, Math.round((W * H) / 7000));
  const bits = [];
  for (let i = 0; i < n; i++) {
    const fromLeft = i % 2 === 0;
    bits.push({
      x: fromLeft ? -20 : W + 20,
      y: H * (0.55 + Math.random() * 0.4),
      vx: (fromLeft ? 1 : -1) * (260 + Math.random() * 520),
      vy: -(520 + Math.random() * 620),
      w: 6 + Math.random() * 8,
      h: 10 + Math.random() * 12,
      r: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 14,
      flip: Math.random() * 6.28,
      vf: 4 + Math.random() * 8,
      col: COLORS[i % COLORS.length],
      shape: Math.random() < 0.25 ? 'circle' : 'rect',
      delay: Math.random() * 500
    });
  }
  return new Promise((resolve) => {
    const t0 = performance.now();
    let last = t0;
    function frame(now) {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const t = now - t0;
      ctx.clearRect(0, 0, W, H);
      for (const b of bits) {
        if (t < b.delay) continue;
        b.vy += 900 * dt;
        b.vx *= 1 - 1.6 * dt;
        b.vy = Math.min(b.vy, 260 + Math.sin(b.flip) * 60);
        b.x += b.vx * dt + Math.sin(b.flip) * 18 * dt;
        b.y += b.vy * dt;
        b.r += b.vr * dt;
        b.flip += b.vf * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, (ms - t) / 900));
        ctx.translate(b.x, b.y);
        ctx.rotate(b.r);
        ctx.scale(1, Math.cos(b.flip));
        ctx.fillStyle = b.col;
        if (b.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, b.w * 0.5, 0, Math.PI * 2); ctx.fill(); }
        else ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.restore();
      }
      if (t < ms) requestAnimationFrame(frame);
      else { ctx.clearRect(0, 0, W, H); canvas.style.display = 'none'; resolve(); }
    }
    requestAnimationFrame(frame);
  });
}
