/* Dokular: Poly Haven (CC0) PBR dokuları + HDRI ortam ışığı + koddan çizilen dokular. */
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CONFIG } from './config.js';

const C = CONFIG.colors;
const SERIF = "'Fraunces', Georgia, serif";

/* Resimleri fetch ile alıp blob adresinden yükle: korumalı çerçevelerde (yayın) da çalışır */
export async function fetchImageURL(path) {
  try {
    const r = await fetch(path);
    if (!r.ok) throw new Error(r.status);
    return URL.createObjectURL(await r.blob());
  } catch (e) {
    return path;
  }
}

export async function loadAssets(renderer, onProgress) {
  const manager = new THREE.LoadingManager();
  manager.onProgress = (url, loaded, total) => onProgress && onProgress(loaded / total);
  const tl = new THREE.TextureLoader(manager);
  const aniso = renderer.capabilities.getMaxAnisotropy();

  let done = 0;
  const load = (path, srgb) =>
    fetchImageURL(path).then((u) => new Promise((res, rej) =>
      tl.load(u, (t) => {
        onProgress && onProgress(++done / 12);
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = aniso;
        res(t);
      }, undefined, rej)
    ));

  // ortam ışığı: HDRI (yerelde) — sunulamazsa yerleşik oda ışığı
  // görünüm yerleşik oda ışığına sabit (yayındaki ile birebir aynı); HDR için adrese ?hdr=1 ekle
  const noHdr = !/hdr=1/.test(location.search);
  const hdrP = noHdr ? Promise.resolve(null) : new Promise((res) => new HDRLoader().load('assets/hdri/artist_workshop_1k.hdr', res, undefined, () => res(null)));

  const [woodD, woodN, woodR, plD, plN, plR, vD, vN, vR, lN, lR, hdr] = await Promise.all([
    load('assets/tex/wood_diff.jpg', true), load('assets/tex/wood_nor.jpg'), load('assets/tex/wood_rough.jpg'),
    load('assets/tex/plaster_diff.jpg', true), load('assets/tex/plaster_nor.jpg'), load('assets/tex/plaster_rough.jpg'),
    load('assets/tex/velvet_diff.jpg', true), load('assets/tex/velvet_nor.jpg'), load('assets/tex/velvet_rough.jpg'),
    load('assets/tex/leather_nor.jpg'), load('assets/tex/leather_rough.jpg'),
    hdrP
  ]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  let env;
  if (hdr) {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    env = pmrem.fromEquirectangular(hdr).texture;
    hdr.dispose();
  } else {
    env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  }
  pmrem.dispose();

  // yazı tipleri dokulara çizilmeden önce yüklensin
  try {
    await Promise.all([
      document.fonts.load("italic 600 80px 'Fraunces'"),
      document.fonts.load("600 40px 'Fraunces'"),
      document.fonts.load("800 40px 'Nunito'")
    ]);
  } catch (e) {}

  return {
    env,
    envIsRoom: !hdr,
    wood: { map: woodD, normalMap: woodN, roughnessMap: woodR },
    plaster: { map: plD, normalMap: plN, roughnessMap: plR },
    velvet: { map: vD, normalMap: vN, roughnessMap: vR },
    leather: { normalMap: lN, roughnessMap: lR }
  };
}

// aynı görüntüyü farklı tekrarla kullanmak için kopya
export function rep(set, rx, ry, rot) {
  const out = {};
  for (const k in set) {
    const t = set[k].clone();
    t.repeat.set(rx, ry);
    if (rot) { t.rotation = rot; t.center.set(0.5, 0.5); }
    t.needsUpdate = true;
    out[k] = t;
  }
  return out;
}

/* ------------------------- koddan çizilen dokular ------------------------- */
export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

function noise(g, w, h, n, alpha, light) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = light ? `rgba(255,255,255,${Math.random() * alpha})` : `rgba(0,0,0,${Math.random() * alpha})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}

// kesim matı (90 × 56 cm ızgara)
export function cuttingMatTex() {
  return canvasTex(2048, 1274, (g, w, h) => {
    g.fillStyle = C.mat; g.fillRect(0, 0, w, h);
    noise(g, w, h, 26000, 0.06, true);
    noise(g, w, h, 26000, 0.08);
    const cm = w / 90, ox = 0, oy = 0;
    g.strokeStyle = C.matLine;
    for (let i = 0; i <= 90; i++) {
      g.globalAlpha = i % 5 === 0 ? 0.55 : 0.2; g.lineWidth = i % 5 === 0 ? 2.2 : 1.1;
      g.beginPath(); g.moveTo(ox + i * cm, 0); g.lineTo(ox + i * cm, h); g.stroke();
    }
    for (let j = 0; j <= 56; j++) {
      g.globalAlpha = j % 5 === 0 ? 0.55 : 0.2; g.lineWidth = j % 5 === 0 ? 2.2 : 1.1;
      g.beginPath(); g.moveTo(0, oy + j * cm); g.lineTo(w, oy + j * cm); g.stroke();
    }
    // 45° kılavuz çizgileri ve daire
    g.globalAlpha = 0.28; g.lineWidth = 1.6;
    for (let k = -60; k < 150; k += 30) { g.beginPath(); g.moveTo(k * cm, 0); g.lineTo((k + 56) * cm, h); g.stroke(); }
    g.beginPath(); g.arc(w / 2, h / 2, 14 * cm, 0, Math.PI * 2); g.stroke();
    // kenar rakamları
    g.globalAlpha = 0.7; g.fillStyle = C.matLine; g.font = `700 ${cm * 0.85}px Nunito, sans-serif`; g.textAlign = 'center';
    for (let i = 5; i < 90; i += 5) { g.fillText(String(i), i * cm, cm * 1.25); g.fillText(String(i), i * cm, h - cm * 0.45); }
    g.textAlign = 'left';
    for (let j = 5; j < 56; j += 5) g.fillText(String(j), cm * 0.35, j * cm + cm * 0.3);
    g.globalAlpha = 0.8; g.font = `italic 600 ${cm * 1.1}px ${SERIF}`;
    g.fillText('Pony Atölyesi · A2', w - cm * 17, h - cm * 1.6);
    g.globalAlpha = 1;
  });
}

// hediye paketi kâğıdı
export function giftPaperTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = C.giftPaper; g.fillRect(0, 0, w, h);
    noise(g, w, h, 9000, 0.05, true);
    g.fillStyle = C.giftPaperLight;
    const s = 64;
    for (let y = 0; y < h + s; y += s) for (let x = 0; x < w + s; x += s) {
      const ox = (y / s) % 2 ? s / 2 : 0;
      g.globalAlpha = 0.7;
      g.beginPath(); g.moveTo(x + ox, y - 7); g.lineTo(x + ox + 6, y); g.lineTo(x + ox, y + 7); g.lineTo(x + ox - 6, y); g.fill();
    }
    g.globalAlpha = 1;
  }, { repeat: true });
}

export function tagTex(text) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = C.tag; g.fillRect(0, 0, w, h);
    noise(g, w, h, 6000, 0.08);
    g.strokeStyle = 'rgba(120,70,40,.35)'; g.lineWidth = 6; g.strokeRect(18, 18, w - 36, h - 36);
    g.fillStyle = C.ribbon; g.font = `italic 600 110px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2 + 20, h / 2 + 6);
    g.fillStyle = '#5a2a1a'; g.beginPath(); g.arc(46, h / 2, 14, 0, Math.PI * 2); g.fill();
  });
}

export function plaqueTex(title, sub) {
  return canvasTex(1024, 300, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#5e3628'); gr.addColorStop(1, C.plaque);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.08})`; g.lineWidth = 1 + Math.random() * 2;
      const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 8, w * 0.6, y - 8, w, y + 3); g.stroke();
    }
    g.strokeStyle = C.plaqueText; g.globalAlpha = 0.7; g.lineWidth = 4; g.strokeRect(26, 26, w - 52, h - 52); g.globalAlpha = 1;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `italic 600 112px ${SERIF}`;
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(title, w / 2 + 3, h * 0.44 + 4);
    g.fillStyle = C.plaqueText; g.fillText(title, w / 2, h * 0.44);
    g.font = `600 30px ${SERIF}`;
    g.fillText(sub.toLocaleUpperCase('tr-TR').split('').join(' '), w / 2, h * 0.8);
  });
}

export function roseArtTex() {
  return canvasTex(512, 640, (g, w, h) => {
    const bg = g.createRadialGradient(w / 2, h * 0.42, 20, w / 2, h / 2, h * 0.7);
    bg.addColorStop(0, '#5a2f42'); bg.addColorStop(1, '#22101a');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    noise(g, w, h, 12000, 0.06, true);
    // yapraklar
    const leaf = (x, y, r, a, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, r, r * 0.38, 0, 0, Math.PI * 2); g.fill(); g.restore(); };
    g.strokeStyle = '#4e6a4c'; g.lineWidth = 9; g.beginPath(); g.moveTo(w / 2, h * 0.5); g.quadraticCurveTo(w / 2 - 20, h * 0.75, w / 2 - 6, h * 0.95); g.stroke();
    leaf(w / 2 - 70, h * 0.68, 60, -0.5, '#5f7d5c'); leaf(w / 2 + 60, h * 0.76, 54, 0.45, '#7f9e76');
    // gül: katman katman yapraklar
    const cx = w / 2, cy = h * 0.4;
    const petal = (r, a, d, col) => { g.save(); g.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85); g.rotate(a); const gg = g.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r); gg.addColorStop(0, '#f7c6d2'); gg.addColorStop(0.6, col); gg.addColorStop(1, '#8e3554'); g.fillStyle = gg; g.beginPath(); g.ellipse(0, 0, r, r * 0.75, 0, 0, Math.PI * 2); g.fill(); g.restore(); };
    for (let i = 0; i < 8; i++) petal(78, i * 0.785 + 0.2, 70, '#d9748f');
    for (let i = 0; i < 6; i++) petal(56, i * 1.047 + 0.5, 40, '#e48aa2');
    for (let i = 0; i < 5; i++) petal(36, i * 1.256, 18, '#c95f7d');
    g.strokeStyle = '#8e3554'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 16, 0.4, 4.6); g.stroke();
    // vernik parlaması
    const v = g.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, h * 0.65);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
  });
}

export function rulerTex() {
  return canvasTex(2048, 96, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e6e8ec'); gr.addColorStop(1, '#a9adb5');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a2a30'; const mm = w / 300;
    for (let i = 0; i <= 300; i++) { const L = i % 10 === 0 ? 40 : i % 5 === 0 ? 28 : 16; g.fillRect(i * mm, 0, 2, L); }
    g.font = '700 26px Nunito, sans-serif'; g.textAlign = 'center';
    for (let i = 1; i < 30; i++) g.fillText(String(i), i * 10 * mm, 72);
  });
}

export function paintLabelTex(col, name, n) {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#f4ecdf'; g.fillRect(0, 0, w, h);
    g.fillStyle = col; g.fillRect(0, 0, w, 46); g.fillRect(0, h - 14, w, 14);
    g.fillStyle = '#3a2430'; g.font = `600 40px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(name, w * 0.3, 84); g.fillText(name, w * 0.8, 84);
    g.font = '800 26px Nunito, sans-serif'; g.fillStyle = '#fff'; g.fillText(String(n).padStart(2, '0'), w * 0.3, 23); g.fillText(String(n).padStart(2, '0'), w * 0.8, 23);
  });
}

export function bookTex(col) {
  return canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    noise(g, w, h, 1500, 0.1);
    g.fillStyle = C.uiGold; g.globalAlpha = 0.85;
    g.fillRect(w * 0.3, h * 0.36, w * 0.4, h * 0.28);
    g.fillRect(w * 0.06, 0, 5, h); g.fillRect(w * 0.94 - 5, 0, 5, h);
    g.globalAlpha = 1;
  });
}

export function pegboardTex() {
  return canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = C.pegboard; g.fillRect(0, 0, w, h);
    noise(g, w, h, 8000, 0.07);
    g.fillStyle = 'rgba(60,35,25,.55)';
    for (let y = 16; y < h; y += 24) for (let x = 16; x < w; x += 24) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
  });
}

export function labelTex(text) {
  return canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = '#f6efe2'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8a6a4a'; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#4a2a20'; g.font = `italic 600 44px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 3);
  });
}

// parıltı (kıvılcım, mum alevi, yıldız) için yumuşak nokta
export function glowTex(inner = '#ffffff', outer = 'rgba(255,200,120,0)') {
  return canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, inner); gr.addColorStop(0.25, inner); gr.addColorStop(1, outer);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

export function flameTex() {
  return canvasTex(64, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h * 0.72, 2, w / 2, h * 0.62, h * 0.5);
    gr.addColorStop(0, 'rgba(255,250,225,1)'); gr.addColorStop(0.35, 'rgba(255,205,110,1)'); gr.addColorStop(0.7, 'rgba(255,140,60,.5)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(w / 2, 4); g.bezierCurveTo(w * 0.95, h * 0.5, w * 0.85, h * 0.95, w / 2, h * 0.96); g.bezierCurveTo(w * 0.15, h * 0.95, w * 0.05, h * 0.5, w / 2, 4); g.fill();
  });
}

/* pony gövdesi deseni — küre UV'sine göre (u=0.5 göğüs, u=0/1 sağrı) */
export function bodyPatternTex(B) {
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = B.coat; g.fillRect(0, 0, w, h);
    const t = B.pattern.type;
    const rnd = mulberry(B.id.length * 97 + B.id.charCodeAt(0));
    if (t === 'ombre') {
      const a = g.createLinearGradient(0, 0, w / 2, 0);
      a.addColorStop(0, B.coat2); a.addColorStop(0.75, hexA(B.coat2, 0));
      g.fillStyle = a; g.fillRect(0, 0, w / 2, h);
      const b = g.createLinearGradient(w, 0, w / 2, 0);
      b.addColorStop(0, B.coat2); b.addColorStop(0.75, hexA(B.coat2, 0));
      g.fillStyle = b; g.fillRect(w / 2, 0, w / 2, h);
    } else {
      for (let i = 0; i < (t === 'stars' ? 38 : 26); i++) {
        let u = rnd();
        if (t !== 'stars') u = rnd() < 0.5 ? rnd() * 0.33 : 0.67 + rnd() * 0.33; // sağrı tarafı
        const x = u * w, y = h * (0.22 + rnd() * 0.56), r = (t === 'stars' ? 10 : 18) + rnd() * (t === 'stars' ? 10 : 26);
        if (t === 'spots') {
          g.fillStyle = B.pattern.color; g.globalAlpha = 0.9;
          g.beginPath(); g.ellipse(x, y, r * 1.3, r, rnd() * 3, 0, Math.PI * 2); g.fill();
        } else if (t === 'dapple') {
          const gr = g.createRadialGradient(x, y, 0, x, y, r * 1.4);
          gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 1.4, 0, Math.PI * 2); g.fill();
        } else {
          g.fillStyle = B.pattern.color; g.globalAlpha = 1;
          g.beginPath();
          for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr * 0.6, y + Math.sin(a) * rr); }
          g.fill();
        }
      }
      g.globalAlpha = 1;
    }
  });
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function mulberry(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rng = mulberry;
