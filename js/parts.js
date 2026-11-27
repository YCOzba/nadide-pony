/* Oyuncak parçaları: uzun parlak saç (kuyruk + yele), baskı gözler, çıkartmalar.
   Saç: her tutam = dolgun bir çekirdek + onlarca ince tel; renkler 2–4 tonlu şeritler hâlinde karışır.
   Kuyruk: kuyruk yuvası orijinli (geriye = -x, aşağı = -y).
   Yele : oyuncağın headGroup koordinatlarında (toy.geom.crest boyunca). */
import * as THREE from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { canvasTex, rng, fetchImageURL } from './assets.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const WHITE = new THREE.Color('#ffffff');

// eski kayıtlarda tek renk olabilir → çok tonlu sete çevir
export function asSet(c) {
  if (Array.isArray(c)) return c;
  const b = new THREE.Color(c);
  return ['#' + b.getHexString(), '#' + b.clone().lerp(WHITE, 0.45).getHexString(), '#' + b.clone().lerp(new THREE.Color('#5a2040'), 0.25).getHexString()];
}

/* ================================ SAÇ ================================ */
function hairGeometry(locks, seed) {
  const rnd = rng(seed);
  const pos = [], nor = [], ht = [], hl = [], idx = [];
  const P = new THREE.Vector3(), N = new THREE.Vector3(), C = new THREE.Vector3();
  function tube(curve, frames, seg, rFn, radial, tFn, ox, oy, spreadFn, wave) {
    const base = pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const u = i / seg;
      curve.getPointAt(u, P);
      const n = frames.normals[i], b = frames.binormals[i];
      const sp = spreadFn(u);
      const w = wave ? Math.sin(u * wave.f + wave.p) * wave.a * u : 0;
      C.copy(P).addScaledVector(n, ox * sp + w).addScaledVector(b, oy * sp);
      const r = rFn(u), t = tFn(u);
      for (let j = 0; j <= radial; j++) {
        const v = (j / radial) * Math.PI * 2, s = Math.sin(v), c = -Math.cos(v);
        N.set(c * n.x + s * b.x, c * n.y + s * b.y, c * n.z + s * b.z).normalize();
        pos.push(C.x + r * N.x, C.y + r * N.y, C.z + r * N.z);
        nor.push(N.x, N.y, N.z);
        ht.push(t); hl.push(u);
      }
    }
    for (let i = 1; i <= seg; i++) for (let j = 1; j <= radial; j++) {
      const a = base + (radial + 1) * (i - 1) + (j - 1), bb = base + (radial + 1) * i + (j - 1), c = base + (radial + 1) * i + j, d = base + (radial + 1) * (i - 1) + j;
      idx.push(a, bb, d, bb, c, d);
    }
  }
  locks.forEach((lk, li) => {
    const curve = new THREE.CatmullRomCurve3(lk.pts, false, 'catmullrom', 0.5);
    const seg = lk.seg || 30;
    const frames = curve.computeFrenetFrames(seg, false);
    const lockT = lk.t ?? li / Math.max(1, locks.length - 1);
    const w = lk.w;
    const taper = (u) => 1 - 0.8 * Math.pow(u, 1.6);
    // dolgun çekirdek (arkası görünmesin)
    tube(curve, frames, seg, (u) => w * 0.7 * taper(u) + 0.0005, 12, () => lockT, 0, 0, () => 0, null);
    // ince teller
    const n = lk.n || 26;
    for (let s = 0; s < n; s++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
      const ox = Math.cos(a) * rr, oy = Math.sin(a) * rr;
      const wave = { f: 6 + rnd() * 6, p: rnd() * 6, a: w * 0.12 };
      tube(curve, frames, seg, (u) => 0.00095 * (1 - u * 0.5), 4, () => lockT + ox * 0.22, ox, oy, (u) => w * (0.95 - 0.5 * u) * taper(u * 0.6), wave);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('hairT', new THREE.Float32BufferAttribute(ht, 1));
  g.setAttribute('hairL', new THREE.Float32BufferAttribute(hl, 1));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(ht.length * 3), 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function colorize(geo, set) {
  const cols = asSet(set).map((c) => new THREE.Color(c));
  const k = cols.length, ht = geo.attributes.hairT.array, hl = geo.attributes.hairL.array, out = geo.attributes.color.array;
  const c = new THREE.Color();
  for (let i = 0; i < ht.length; i++) {
    let t = ht[i] * 1.6 + hl[i] * 0.45;
    t = ((t % 1) + 1) % 1;
    const x = t * k, a = Math.floor(x) % k, f = x - Math.floor(x);
    const sm = f * f * (3 - 2 * f);
    c.copy(cols[a]).lerp(cols[(a + 1) % k], sm);
    out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b;
  }
  geo.attributes.color.needsUpdate = true;
}

function hairMesh(locks, set, seed) {
  const geo = hairGeometry(locks, seed);
  colorize(geo, set);
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.52, clearcoat: 0.18, clearcoatRoughness: 0.3, sheen: 0.22, sheenColor: new THREE.Color('#ffe8f4'), sheenRoughness: 0.45 });
  const m = new THREE.Mesh(geo, mat);
  m.userData.hair = true;
  m.castShadow = true; m.receiveShadow = true;
  const g = new THREE.Group();
  g.add(m);
  return g;
}

export function recolor(obj, set) {
  obj.traverse((m) => { if (m.isMesh && m.userData.hair) colorize(m.geometry, set); });
}

// uca doğru bukle (xy düzleminde spiral)
function curlFrom(p, dir, r0, turns, n) {
  const out = [];
  const c = V(p.x + dir * r0, p.y, p.z);
  for (let i = 1; i <= n; i++) {
    const a = (i / n) * turns * Math.PI * 2;
    const r = r0 * (1 - (i / n) * 0.6);
    out.push(V(c.x - dir * Math.cos(a) * r, c.y - Math.sin(a) * r, p.z + i * 0.0004));
  }
  return out;
}

/* ================================ KUYRUK ================================ */
// ana eğri boyunca birbirine dolanan 3 tutam (örgü / burgu)
function helixLocks(base, turns, radius, w, n, tOff = 0, flat = 0.6) {
  const curve = new THREE.CatmullRomCurve3(base);
  const seg = 60, frames = curve.computeFrenetFrames(seg, false);
  const locks = [];
  for (let k = 0; k < 3; k++) {
    const pts = [];
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, a = u * turns * Math.PI * 2 + (k * Math.PI * 2) / 3;
      const r = radius * (1 - u * 0.25);
      pts.push(curve.getPointAt(u).addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r * flat));
    }
    locks.push({ pts, w, n, t: tOff + k * 0.33, seg: 70 });
  }
  return locks;
}

export function buildTail(style, set, geom) {
  const L = geom.tailDrop || 0.09;
  const locks = [];
  const fan = (count, spread, w, n, lenK, wave, end) => {
    for (let i = 0; i < count; i++) {
      const f = i / (count - 1) - 0.5, zf = f * spread;
      const len = lenK * (0.9 + Math.sin(i * 2.3) * 0.08);
      const pts = [V(0, 0, 0), V(-0.014, 0.01, zf * 0.25), V(-0.03, 0.004, zf * 0.55)];
      for (let s = 1; s <= 6; s++) {
        const u = s / 6;
        pts.push(V(-0.036 - 0.02 * u + Math.sin(u * Math.PI * 2.6 + i * 0.7) * wave, -0.004 - L * 0.86 * u * len, zf * (0.75 + 0.55 * u)));
      }
      if (end) end(pts, i, f);
      locks.push({ pts, w, n, t: i / (count - 1), seg: end ? 46 : 32 });
    }
  };
  if (style === 'wavy') {
    fan(9, 0.042, 0.0125, 30, 1, 0.011, (p) => { const l = p[p.length - 1]; p.push(V(l.x - 0.012, l.y + 0.004, l.z)); });
  } else if (style === 'curly') {
    fan(8, 0.044, 0.0115, 28, 0.85, 0.004, (p, i) => p.push(...curlFrom(p[p.length - 1], i % 2 ? 1 : -1, 0.012, 1.6, 12)));
  } else if (style === 'straight') {
    fan(10, 0.03, 0.0115, 30, 1.05, 0.0015, (p) => { const l = p[p.length - 1]; p.push(V(l.x - 0.018, l.y - 0.002, l.z)); });
  } else if (style === 'fluffy') {
    fan(12, 0.07, 0.016, 32, 0.78, 0.009, null);
    for (let i = 0; i < 4; i++) {
      const z = i - 1.5;
      locks.push({ pts: [V(0, 0, 0), V(-0.014, 0.016, z * 0.008), V(-0.03, 0.014, z * 0.014), V(-0.042, -0.004, z * 0.018)], w: 0.016, n: 26, t: 0.2 + i * 0.2, seg: 24 });
    }
  } else if (style === 'braid') {
    const base = [V(0, 0, 0), V(-0.016, 0.006, 0), V(-0.032, -0.012, 0), V(-0.04, -0.04, 0), V(-0.044, -0.064, 0)];
    locks.push(...helixLocks(base, 3.2, 0.0065, 0.0085, 22));
    const e = V(-0.044, -0.064, 0);
    for (let i = 0; i < 6; i++) {
      const f = i / 5 - 0.5;
      locks.push({ pts: [e.clone(), V(e.x - 0.004 + f * 0.01, e.y - 0.012, f * 0.012), V(e.x - 0.008 + f * 0.02, e.y - 0.026, f * 0.02)], w: 0.007, n: 18, t: i / 5, seg: 18 });
    }
  } else { // corkscrew: kalın, yaylı spiral bukle
    const axis = (u) => V(-0.03 - 0.018 * u, -0.006 - L * 0.78 * u, 0);
    for (let k = 0; k < 3; k++) {
      const pts = [V(0, 0, 0), V(-0.016, 0.008, 0)];
      for (let i = 0; i <= 48; i++) {
        const u = i / 48, a = u * 3.4 * Math.PI * 2 + (k * Math.PI * 2) / 3, r = 0.014 * (1 - u * 0.35);
        const c = axis(u);
        pts.push(V(c.x + Math.cos(a) * r, c.y, Math.sin(a) * r));
      }
      locks.push({ pts, w: 0.0105, n: 26, t: k * 0.33, seg: 110 });
    }
  }
  return hairMesh(locks, set, 11 + style.length);
}

/* ================================ YELE ================================ */
export function buildMane(style, set, geom) {
  const crest = new THREE.CatmullRomCurve3(geom.crest);
  const locks = [];
  const outAt = (u) => { const t = crest.getTangentAt(u); return V(-t.y, t.x, 0).normalize(); };
  // sırttan yana dökülen tutamlar
  const falls = (roots, len, w, n, wave, both, end) => {
    for (let i = 0; i < roots; i++) {
      const u = 0.03 + (i / (roots - 1)) * 0.86;
      const R = crest.getPointAt(u);
      const onHead = u > 0.55;
      const sides = both ? [1, -1] : (i % 3 === 2 ? [1, -1] : [1]);
      sides.forEach((sd) => {
        const bx = onHead ? -0.014 - (0.022 * (u - 0.55)) / 0.45 : -0.003;
        const Lk = len * (onHead ? 0.9 : 1.05);
        const pts = [R.clone(), R.clone().add(V(bx * 0.15, 0.007, sd * 0.007))];
        for (let s = 1; s <= 5; s++) {
          const q = s / 5;
          pts.push(R.clone().add(V(bx * (0.4 + 0.7 * q) + Math.sin(q * 7 + i) * wave, 0.003 - Lk * q, sd * (0.016 + 0.006 * Math.sin(q * 3)))));
        }
        if (end) end(pts, i, sd);
        locks.push({ pts, w, n, t: (i / (roots - 1)) * 0.9 + (sd < 0 ? 0.15 : 0), seg: end ? 40 : 28 });
      });
    }
  };
  const F = crest.getPointAt(1);
  const forelock = (w, curl, straight) => {
    const fl = [F.clone(), F.clone().add(V(0.008, 0.007, 0.004)), F.clone().add(V(0.019, 0.003, 0.009)), F.clone().add(V(0.025, -0.007, 0.012)), F.clone().add(V(0.026, straight ? -0.02 : -0.016, 0.013))];
    if (curl) fl.push(...curlFrom(fl[fl.length - 1], 1, 0.006, 1.1, 8));
    locks.push({ pts: fl, w, n: 28, t: 0.2, seg: curl ? 34 : 26 });
    locks.push({ pts: fl.map((p, i) => p.clone().add(V(-0.0025 * i, 0.001 * i, -0.005 * i))), w: w * 0.9, n: 24, t: 0.55, seg: curl ? 34 : 26 });
  };
  if (style === 'wavy') {
    falls(13, 0.066, 0.0118, 30, 0.007, false, null); forelock(0.0095);
  } else if (style === 'curly') {
    falls(11, 0.052, 0.0112, 28, 0.003, false, (p, i, sd) => p.push(...curlFrom(p[p.length - 1], sd, 0.009, 1.4, 10)));
    forelock(0.0095, true);
  } else if (style === 'straight') {
    falls(15, 0.078, 0.0105, 28, 0.0012, false, null); forelock(0.01, false, true);
  } else if (style === 'fluffy') {
    falls(15, 0.046, 0.016, 30, 0.006, true, null);
    for (let i = 0; i < 8; i++) {
      const u = 0.1 + i * 0.11, R = crest.getPointAt(u), o = outAt(u);
      locks.push({ pts: [R.clone(), R.clone().addScaledVector(o, 0.008), R.clone().addScaledVector(o, 0.014).add(V(-0.006, 0, 0.004))], w: 0.015, n: 22, t: i / 7, seg: 16 });
    }
    forelock(0.012);
  } else if (style === 'braid') {
    // sırt boyunca uzanan kalın örgü, boyun dibinde aşağı sarkar
    const base = [];
    for (let i = 0; i <= 8; i++) base.push(crest.getPointAt(1 - i / 8).add(V(0, 0.004, 0.006)));
    const last = base[base.length - 1];
    base.push(last.clone().add(V(-0.004, -0.018, 0.008)), last.clone().add(V(-0.002, -0.036, 0.01)));
    locks.push(...helixLocks(base, 7, 0.0055, 0.0078, 20));
    const e = base[base.length - 1];
    for (let i = 0; i < 5; i++) {
      const f = i / 4 - 0.5;
      locks.push({ pts: [e.clone(), e.clone().add(V(f * 0.008, -0.01, 0.002)), e.clone().add(V(f * 0.014, -0.02, 0.004))], w: 0.006, n: 16, t: i / 4, seg: 14 });
    }
    falls(7, 0.03, 0.009, 20, 0.003, false, null);
    forelock(0.009);
  } else { // spiky: sırtta dik, sivri tepe
    for (let i = 0; i < 11; i++) {
      const u = Math.min(0.99, 0.03 + i * 0.094), R = crest.getPointAt(u), o = outAt(u), t = crest.getTangentAt(u);
      const len = 0.03 + 0.012 * Math.sin((i / 10) * Math.PI);
      locks.push({ pts: [R.clone().addScaledVector(o, -0.002), R.clone().addScaledVector(o, len * 0.5).addScaledVector(t, -0.004), R.clone().addScaledVector(o, len).addScaledVector(t, -0.012)], w: 0.0135, n: 24, t: i / 10, seg: 18 });
    }
    locks.push({ pts: [F.clone(), F.clone().add(V(0.012, 0.012, 0.002)), F.clone().add(V(0.028, 0.012, 0.004))], w: 0.012, n: 24, t: 0.4, seg: 18 });
  }
  return hairMesh(locks, set, 29 + style.length);
}

/* ================================ BASKI GÖZ ================================ */
const eyeCache = new Map();
export function eyeTex(style, set, closed = false, flip = false, socket = false) {
  set = asSet(set);
  const key = [style, set.join(), closed, flip, socket].join('|');
  if (eyeCache.has(key)) return eyeCache.get(key);
  const c0 = new THREE.Color(set[0]), c1 = new THREE.Color(set[1] || set[0]);
  const dark = '#' + c1.clone().lerp(new THREE.Color('#1a0820'), 0.55).getHexString();
  const mid = '#' + c0.getHexString();
  const light = '#' + c0.clone().lerp(WHITE, 0.55).getHexString();
  const t = canvasTex(512, 512, (g, w, h) => {
    if (flip) { g.translate(w, 0); g.scale(-1, 1); }
    const cx = 250, cy = 285; // ön taraf: sağ
    const lash = (x0, y0, x1, y1, cxp, cyp, wd) => { g.lineWidth = wd; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cxp, cyp, x1, y1); g.stroke(); };
    g.lineCap = 'round';
    g.strokeStyle = '#1e0c1c';
    g.fillStyle = '#1e0c1c';
    if (closed) {
      lash(cx - 140, cy + 10, cx + 135, cy + 20, cx, cy + 95, 20);
      lash(cx - 120, cy + 25, cx - 190, cy - 30, cx - 175, cy + 20, 15);
      lash(cx - 135, cy + 5, cx - 200, cy - 75, cx - 190, cy - 20, 13);
      return;
    }
    // göz akı (çukur modunda tüm doku beyaz: çukurun kenarlarına kadar)
    g.save();
    const sg = g.createLinearGradient(0, cy - 180, 0, cy + 180);
    sg.addColorStop(0, '#e6e0f0'); sg.addColorStop(0.3, '#ffffff'); sg.addColorStop(1, '#fbf8ff');
    g.fillStyle = sg;
    if (socket) g.fillRect(0, 0, w, h);
    g.beginPath(); g.ellipse(cx, cy, 142, 182, 0, 0, Math.PI * 2);
    if (!socket) g.fill();
    g.clip();
    // iris (öne ve aşağı kaymış, büyük)
    // iris: göz akının ~%70'i, öne ve hafif aşağı (orantılı)
    const ix = cx + 28, iy = cy + 16, irx = 98, iry = 128;
    const ig = g.createLinearGradient(0, iy - iry, 0, iy + iry);
    ig.addColorStop(0, dark); ig.addColorStop(0.5, mid); ig.addColorStop(1, light);
    g.fillStyle = ig; g.beginPath(); g.ellipse(ix, iy, irx, iry, 0, 0, Math.PI * 2); g.fill();
    // iris içi ışık halkası (canlılık)
    const rg = g.createRadialGradient(ix, iy + 40, 10, ix, iy + 30, iry);
    rg.addColorStop(0, 'rgba(255,255,255,.28)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fill();
    g.strokeStyle = dark; g.lineWidth = 7; g.stroke();
    // göz bebeği
    g.fillStyle = '#16061a';
    if (style === 'star') {
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 22 : 54; g.lineTo(ix + Math.cos(a) * r * 0.85, iy + 4 + Math.sin(a) * r); } g.fill();
    } else if (style === 'heart') {
      const s = 44, y = iy;
      g.beginPath(); g.moveTo(ix, y + 0.9 * s);
      g.bezierCurveTo(ix - 0.2 * s, y + 0.7 * s, ix - s, y + 0.2 * s, ix - s, y - 0.3 * s);
      g.bezierCurveTo(ix - s, y - 0.8 * s, ix - 0.4 * s, y - s, ix, y - 0.5 * s);
      g.bezierCurveTo(ix + 0.4 * s, y - s, ix + s, y - 0.8 * s, ix + s, y - 0.3 * s);
      g.bezierCurveTo(ix + s, y + 0.2 * s, ix + 0.2 * s, y + 0.7 * s, ix, y + 0.9 * s); g.fill();
    } else if (style === 'diamond') {
      g.beginPath(); g.moveTo(ix, iy - 66); g.lineTo(ix + 40, iy); g.lineTo(ix, iy + 66); g.lineTo(ix - 40, iy); g.closePath(); g.fill();
    } else if (style === 'flower') {
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 5; g.beginPath(); g.ellipse(ix + Math.cos(a) * 26, iy + Math.sin(a) * 30, 22, 26, a, 0, Math.PI * 2); g.fill(); }
      g.beginPath(); g.arc(ix, iy, 22, 0, Math.PI * 2); g.fill();
    } else {
      g.beginPath(); g.ellipse(ix, iy, 44, 62, 0, 0, Math.PI * 2); g.fill();
    }
    // parıltılar
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(ix - 38, iy - 56, 30, 22, -0.4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(ix + 40, iy + 54, 13, 0, Math.PI * 2); g.fill();
    if (style === 'sparkle') {
      const sp = (x, y, r) => { g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); };
      sp(ix + 32, iy - 28, 22); sp(ix - 50, iy + 32, 14); sp(ix + 6, iy + 22, 9);
    }
    // üst gölge
    const tg = g.createLinearGradient(0, cy - 182, 0, cy - 60);
    tg.addColorStop(0, 'rgba(60,20,60,.35)'); tg.addColorStop(1, 'rgba(60,20,60,0)');
    g.fillStyle = tg; g.fillRect(0, 0, w, h);
    g.restore();
    // göz kapağı çizgisi + kirpikler (arka-üst)
    g.strokeStyle = '#1e0c1c';
    if (socket) {
      g.lineWidth = 7; g.beginPath(); g.ellipse(cx, cy, 140, 180, 0, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 18; g.beginPath(); g.ellipse(cx, cy, 138, 178, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      return;
    }
    g.lineWidth = 16; g.beginPath(); g.ellipse(cx, cy, 142, 182, 0, Math.PI * 1.08, Math.PI * 1.9); g.stroke();
    lash(cx - 128, cy - 80, cx - 198, cy - 128, cx - 170, cy - 82, 15);
    lash(cx - 104, cy - 120, cx - 168, cy - 190, cx - 148, cy - 140, 13);
    lash(cx - 70, cy - 152, cx - 116, cy - 226, cx - 104, cy - 176, 11);
  });
  eyeCache.set(key, t);
  return t;
}

function decalOnHead(toy, tex, sizeK, opacity, offset = 0, sizes = null) {
  const meshes = [];
  toy.root.updateMatrixWorld(true);
  const inv = toy.head.matrixWorld.clone().invert();
  toy.geom.eyeAnchors.forEach((a, i) => {
    const pw = toy.head.localToWorld(a.p.clone());
    const nw = a.n.clone().transformDirection(toy.head.matrixWorld);
    const helper = new THREE.Object3D();
    helper.position.copy(pw);
    helper.up.set(0, 1, 0);
    helper.lookAt(pw.clone().add(nw));
    const s = sizes ? sizes[i] : toy.geom.head * sizeK;
    const geo = new DecalGeometry(toy.headMesh, pw, helper.rotation, new THREE.Vector3(s, s, s * 0.8));
    geo.applyMatrix4(inv);
    const map = Array.isArray(tex) ? tex[i] : tex;
    const mat = new THREE.MeshPhysicalMaterial({ map, transparent: true, alphaTest: 0.03, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, polygonOffset: true, polygonOffsetFactor: -4 - offset, depthWrite: false, opacity });
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = 3 + offset;
    toy.head.add(m);
    meshes.push(m);
  });
  return meshes;
}

/* göz: modelin göz çukuruna tam oturan yüzey + parlak mercek + kirpik baskısı */
function lashTex(flip) {
  const key = 'lash|' + flip;
  if (eyeCache.has(key)) return eyeCache.get(key);
  const t = canvasTex(512, 512, (g) => {
    if (flip) { g.translate(512, 0); g.scale(-1, 1); }
    const cx = 250, cy = 285;
    g.strokeStyle = '#1e0c1c'; g.fillStyle = '#1e0c1c'; g.lineCap = 'round';
    const lash = (x0, y0, x1, y1, qx, qy, wd) => { g.lineWidth = wd; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(qx, qy, x1, y1); g.stroke(); };
    lash(cx - 124, cy - 92, cx - 200, cy - 140, cx - 172, cy - 92, 16);
    lash(cx - 96, cy - 132, cx - 166, cy - 206, cx - 146, cy - 152, 14);
    lash(cx - 58, cy - 160, cx - 104, cy - 238, cx - 94, cy - 186, 12);
  });
  eyeCache.set(key, t);
  return t;
}
function lidTex(coat) {
  const key = 'lid|' + coat;
  if (eyeCache.has(key)) return eyeCache.get(key);
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = coat; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1e0c1c'; g.lineWidth = 18; g.lineCap = 'round';
    g.beginPath(); g.moveTo(110, 300); g.quadraticCurveTo(250, 390, 392, 300); g.stroke();
  });
  eyeCache.set(key, t);
  return t;
}

function clearEyes(toy) {
  ['eye', 'eyeGuide', 'eyeExtra'].forEach((k) => {
    (toy.parts[k] || []).forEach((m) => { m.removeFromParent(); m.geometry.dispose && !m.userData.sharedGeo && m.geometry.dispose(); m.material.dispose(); });
    toy.parts[k] = null;
  });
}

export function makeEyeDecals(toy, style, set, opacity = 1) {
  set = asSet(set);
  clearEyes(toy);
  const eyes = [], extra = [];
  const coat = toy.coatColor || toy.body.coat;
  toy.geom.sockets.forEach((k, i) => {
    const open = eyeTex(style, set, false, false, true);
    // canlı renk: dokunun kendisi hafifçe ışık saçar
    const eye = new THREE.Mesh(k.eyeGeo, new THREE.MeshPhysicalMaterial({
      map: open, emissive: '#ffffff', emissiveMap: open, emissiveIntensity: 0.1,
      roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, transparent: opacity < 1, opacity
    }));
    eye.userData.sharedGeo = true;
    eye.userData.open = open;
    eye.userData.closed = lidTex(coat);
    eye.renderOrder = 2;
    toy.head.add(eye);
    eyes.push(eye);
    // şeffaf, kubbeli mercek: parlaklık ve yansıma
    const lens = new THREE.Mesh(k.lensGeo, new THREE.MeshPhysicalMaterial({
      color: '#ffffff', transparent: true, opacity: 0.06, roughness: 0, metalness: 0,
      clearcoat: 1, clearcoatRoughness: 0, specularIntensity: 1, envMapIntensity: 1.2, depthWrite: false
    }));
    lens.userData.sharedGeo = true;
    lens.userData.lens = true;
    lens.renderOrder = 4;
    toy.head.add(lens);
    extra.push(lens);
  });
  // kirpikler (yüz derisine baskı)
  const flips = toy.geom.eyeAnchors.map((a) => a.n.z < 0);
  const lashMeshes = decalOnHead(toy, flips.map((f) => lashTex(f)), 0, opacity, 2,
    toy.geom.sockets.map((k) => (k.a * 512) / 142 * 1.02));
  extra.push(...lashMeshes);
  toy.parts.eye = eyes;
  toy.parts.eyeExtra = extra;
  return eyes.concat(lashMeshes);
}

// boş oyuncak: çukurlar gövde renginde, hafif kesik çizgi (göz yeri belli)
const guideCache = new Map();
export function makeEyeGuides(toy) {
  clearEyes(toy);
  const coat = toy.coatColor || toy.body.coat;
  if (!guideCache.has(coat)) {
    guideCache.set(coat, canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = coat; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(70,30,60,.35)'; g.lineWidth = 8; g.setLineDash([22, 18]);
      g.beginPath(); g.ellipse(250, 285, 128, 166, 0, 0, Math.PI * 2); g.stroke();
    }));
  }
  const tex = guideCache.get(coat);
  toy.parts.eyeGuide = toy.geom.sockets.map((k) => {
    const m = new THREE.Mesh(k.eyeGeo, new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.32, clearcoat: 0.5 }));
    m.userData.sharedGeo = true;
    toy.head.add(m);
    return m;
  });
}

/* göz kırpma: göz dokusu ↔ göz kapağı */
export function setBlink(toy, closed) {
  (toy.parts.eye || []).forEach((m) => {
    const want = closed ? lidTex(toy.coatColor || toy.body.coat) : m.userData.open;
    if (want && m.material.map !== want) {
      m.material.map = want;
      m.material.emissiveMap = closed ? null : want;
      m.material.emissiveIntensity = closed ? 0 : 0.1;
      m.material.needsUpdate = true;
    }
  });
  (toy.parts.eyeExtra || []).forEach((m) => { if (m.userData.lens) m.visible = !closed; });
}

/* çerçevede/sürüklerken gösterilen düz göz baskısı */
export function eyePlane(style, set, size, flip) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: eyeTex(style, set, false, !!flip), transparent: true, alphaTest: 0.03, roughness: 0.25, side: THREE.DoubleSide }));
  m.userData.eye = { style, flip: !!flip };
  return m;
}
export function recolorEyePlanes(obj, set) {
  obj.traverse((m) => { if (m.userData.eye) { m.material.map = eyeTex(m.userData.eye.style, set, false, m.userData.eye.flip); m.material.needsUpdate = true; } });
}

/* ================================ ÇIKARTMA ================================ */
// görseller: assets/stickers/<id>.png (kare, şeffaf arka plan)
const stickerCache = new Map();
const stickerLoader = new THREE.TextureLoader();
export function stickerTex(id) {
  if (stickerCache.has(id)) return stickerCache.get(id);
  const t = new THREE.Texture();
  fetchImageURL('assets/stickers/' + id + '.png').then((u) => stickerLoader.load(u, (img) => { t.image = img.image; t.needsUpdate = true; }));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  stickerCache.set(id, t);
  return t;
}

/* kalçanın iki yanına çıkartma (gövdenin kıvrımına oturan decal) */
export function makeDecals(toy, id, set, opacity = 1) {
  (toy.parts.sticker || []).forEach((m) => { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); });
  toy.root.updateMatrixWorld(true);
  const inv = toy.root.matrixWorld.clone().invert();
  const tex = stickerTex(id);
  const size = toy.geom.head * 0.95;
  const meshes = toy.hip.map((h) => {
    const pw = toy.root.localToWorld(h.p.clone());
    const nw = h.n.clone().transformDirection(toy.root.matrixWorld);
    const helper = new THREE.Object3D();
    helper.position.copy(pw);
    helper.lookAt(pw.clone().add(nw));
    const geo = new DecalGeometry(toy.bodyMesh, pw, helper.rotation, new THREE.Vector3(size, size, size));
    geo.applyMatrix4(inv);
    const mat = new THREE.MeshPhysicalMaterial({ map: tex, transparent: true, alphaTest: 0.02, roughness: 0.35, clearcoat: 0.8, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false, opacity });
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = 2;
    toy.slots.decals.add(m);
    return m;
  });
  toy.parts.sticker = meshes;
  return meshes;
}
