/* Pembe duman bombası: kabarık bulut parçacıkları + pırıltılar (canvas).
   Ekranı tamamen pembeyle doldurur, sonra dağılır. */
import { CONFIG } from './config.js';

const SM = {};
{
  let canvas, ctx, sprites = null;

  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgba = (h, a) => { const [r, g, b] = hexToRgb(h); return `rgba(${r},${g},${b},${a})`; };

  // bir kez çizilen yumuşak bulut "damgaları" (her karede yeniden çizmekten çok daha ucuz)
  function makeSprite(base, light) {
    const S = 256, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    g.filter = 'blur(5px)'; // desteklenmezse yok sayılır
    const blobs = 11 + ((Math.random() * 5) | 0);
    for (let i = 0; i < blobs; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.pow(Math.random(), 0.7) * S * 0.2;
      const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * 0.8;
      const r = S * (0.12 + Math.random() * 0.12);
      const grd = g.createRadialGradient(x - r * 0.2, y - r * 0.25, r * 0.1, x, y, r);
      grd.addColorStop(0, rgba(light, 0.6));
      grd.addColorStop(0.5, rgba(base, 0.5));
      grd.addColorStop(1, rgba(base, 0));
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  function ensure() {
    canvas = canvas || document.getElementById('smoke');
    ctx = ctx || canvas.getContext('2d');
    if (!sprites) {
      const cols = CONFIG.colors.smoke;
      sprites = [];
      for (let i = 0; i < 8; i++) sprites.push(makeSprite(cols[i % cols.length][0], cols[i % cols.length][1]));
    }
    const W = window.innerWidth, H = window.innerHeight;
    // duman yumuşak olduğu için düşük çözünürlük yeterli (telefonda hız için)
    const q = Math.min(1, 1280 / Math.max(W, H));
    canvas.width = Math.round(W * q);
    canvas.height = Math.round(H * q);
    ctx.setTransform(q, 0, 0, q, 0, 0);
    return { W, H };
  }

  const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeIn = (t) => t * t;

  function star4(x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x, y, x + s, y);
    ctx.quadraticCurveTo(x, y, x, y + s);
    ctx.quadraticCurveTo(x, y, x - s, y);
    ctx.quadraticCurveTo(x, y, x, y - s);
    ctx.fill();
  }

  /* run(x, y, {onFull}) → Promise; onFull ekran tamamen pembeyken çağrılır */
  SM.run = function (ox, oy, opts) {
    opts = opts || {};
    const C = CONFIG.colors;
    const reduced = !!opts.reduced;
    const { W, H } = ensure();
    const diag = Math.hypot(W, H);

    const T_BURST = reduced ? 500 : 1100;
    const T_HOLD = reduced ? 600 : 700;
    const T_CLEAR = reduced ? 800 : 2600;
    const total = T_BURST + T_HOLD + T_CLEAR;

    const n = reduced ? 0 : Math.round(Math.min(CONFIG.perf.maxSmokePuffs, Math.max(36, (W * H) / 20000)));
    const puffs = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const reach = Math.pow(Math.random(), 0.6) * diag * 0.62;
      puffs.push({
        a,
        tx: ox + Math.cos(a) * reach,
        ty: oy + Math.sin(a) * reach * 0.85,
        r: diag * (0.1 + Math.random() * 0.1),
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 0.5,
        spr: sprites[i % sprites.length],
        delay: Math.random() * 250,
        out: 0.3 + Math.random() * 0.7,
        fade: Math.random(),
        wob: Math.random() * 6.28
      });
    }
    const sparks = [];
    const m = reduced ? 0 : n < 50 ? 18 : 32;
    for (let i = 0; i < m; i++) {
      sparks.push({
        x: Math.random() * W, y: Math.random() * H,
        s: 5 + Math.random() * 9,
        t0: 250 + Math.random() * (T_BURST + T_HOLD + 900),
        life: 700 + Math.random() * 900,
        col: C.sparkle[i % C.sparkle.length]
      });
    }

    canvas.style.display = 'block';
    return new Promise((resolve) => {
      let fired = false;
      const t0 = performance.now();
      function frame(now) {
        const t = now - t0;
        ctx.clearRect(0, 0, W, H);

        // zemin pembesi: ekranın tamamen kaplanmasını garanti eder
        let baseA;
        if (t < T_BURST) baseA = reduced ? t / T_BURST : Math.pow(clamp((t - 350) / (T_BURST - 350)), 1.5);
        else if (t < T_BURST + T_HOLD) baseA = 1;
        else baseA = 1 - clamp((t - T_BURST - T_HOLD) / (reduced ? T_CLEAR : 900));
        if (baseA > 0) {
          ctx.globalAlpha = baseA;
          ctx.fillStyle = C.smokeFill;
          ctx.fillRect(0, 0, W, H);
        }

        // patlama flaşı
        if (!reduced && t < 450) {
          const p = t / 450, rr = 20 + p * diag * 0.35;
          const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, rr);
          g.addColorStop(0, 'rgba(255,255,255,0.95)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = 1 - p;
          ctx.fillStyle = g;
          ctx.fillRect(ox - rr, oy - rr, rr * 2, rr * 2);
        }

        // bulutlar
        for (let i = 0; i < puffs.length; i++) {
          const p = puffs[i];
          const tb = clamp((t - p.delay) / T_BURST), e = easeOut(tb);
          let x = ox + (p.tx - ox) * e, y = oy + (p.ty - oy) * e;
          let r = p.r * (0.15 + 0.85 * e) * (1 + Math.sin(t * 0.0015 + p.wob) * 0.05);
          let alpha = Math.min(1, tb * 4);
          if (t > T_BURST + T_HOLD) {
            const tc = clamp((t - T_BURST - T_HOLD - p.fade * T_CLEAR * 0.4) / (T_CLEAR * 0.6));
            const ec = easeIn(tc);
            x += Math.cos(p.a) * diag * 0.35 * p.out * ec;
            y += Math.sin(p.a) * diag * 0.35 * p.out * ec - diag * 0.12 * ec;
            r *= 1 + 0.4 * ec;
            alpha *= 1 - tc;
          }
          if (alpha <= 0.01) continue;
          ctx.globalAlpha = alpha;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(p.rot + (p.vr * t) / 1000);
          ctx.drawImage(p.spr, -r, -r, r * 2, r * 2);
          ctx.restore();
        }

        // pırıltılar
        for (let i = 0; i < sparks.length; i++) {
          const s = sparks[i], lt = (t - s.t0) / s.life;
          if (lt <= 0 || lt >= 1) continue;
          ctx.globalAlpha = Math.sin(lt * Math.PI);
          ctx.fillStyle = s.col;
          star4(s.x, s.y - lt * 30, s.s * (0.6 + 0.4 * Math.sin(lt * Math.PI)));
        }
        ctx.globalAlpha = 1;

        if (!fired && t >= T_BURST + 120) {
          fired = true;
          try { opts.onFull && opts.onFull(); } catch (e) { console.error(e); }
        }

        if (t < total) requestAnimationFrame(frame);
        else {
          ctx.clearRect(0, 0, W, H);
          canvas.style.display = 'none';
          resolve();
        }
      }
      requestAnimationFrame(frame);
    });
  };
}
export const runSmoke = (x, y, opts) => SM.run(x, y, opts);
