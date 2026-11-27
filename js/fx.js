/* Küçük efektler: ışıltı patlaması, hedef halkası. */
import * as THREE from 'three';
import { canvasTex } from './assets.js';
import { tween, ease } from './tween.js';

let starT = null, ringT = null;
function starTex() {
  return (starT = starT || canvasTex(128, 128, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,240,220,.6)'); gr.addColorStop(1, 'rgba(255,200,230,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(cx, 4); g.quadraticCurveTo(cx, cy, w - 4, cy); g.quadraticCurveTo(cx, cy, cx, h - 4); g.quadraticCurveTo(cx, cy, 4, cy); g.quadraticCurveTo(cx, cy, cx, 4); g.fill();
  }));
}
function ringTex() {
  return (ringT = ringT || canvasTex(256, 256, (g, w, h) => {
    const cx = w / 2;
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = `rgba(255,226,160,${0.9 - i * 0.3})`;
      g.lineWidth = 10 - i * 3;
      g.beginPath(); g.arc(cx, cx, 96 - i * 14, 0, Math.PI * 2); g.stroke();
    }
    g.fillStyle = 'rgba(255,236,190,.25)'; g.beginPath(); g.arc(cx, cx, 70, 0, Math.PI * 2); g.fill();
  }));
}

const COLORS = ['#ffffff', '#ffe6a8', '#ffd0e4', '#fff3c8'];

export function sparkleBurst(scene, pos, opts = {}) {
  const n = opts.count || 18, size = opts.size || 0.014, spread = opts.spread || 0.06;
  const group = new THREE.Group();
  group.position.copy(pos);
  scene.add(group);
  const items = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: starTex(), color: COLORS[i % COLORS.length], blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true });
    const s = new THREE.Sprite(m);
    const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 - 0.2, Math.random() - 0.5).normalize();
    items.push({ s, dir, sp: 0.5 + Math.random() * 0.7, rot: (Math.random() - 0.5) * 4 });
    group.add(s);
  }
  return tween(opts.ms || 750, (e, t) => {
    for (const it of items) {
      it.s.position.copy(it.dir).multiplyScalar(spread * it.sp * e);
      const k = size * (1 - t * 0.85) * (0.6 + it.sp * 0.6);
      it.s.scale.set(k, k, 1);
      it.s.material.rotation = it.rot * t;
      it.s.material.opacity = 1 - t * t;
    }
  }, ease.out).then(() => {
    group.removeFromParent();
    items.forEach((i) => i.s.material.dispose());
  });
}

export function makeTargetRing() {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex(), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0 }));
  s.renderOrder = 10;
  s.scale.set(0.03, 0.03, 1);
  let near = 0, nearT = 0, vis = 0, visT = 0;
  return {
    sprite: s,
    set(visible, isNear) { visT = visible ? 1 : 0; nearT = isNear ? 1 : 0; },
    update(dt, t) {
      vis += (visT - vis) * Math.min(1, dt * 6);
      near += (nearT - near) * Math.min(1, dt * 10);
      const pulse = 1 + 0.12 * Math.sin(t * 5);
      const k = (0.026 + near * 0.012) * pulse;
      s.scale.set(k, k, 1);
      s.material.opacity = vis * (0.45 + near * 0.55);
      s.visible = vis > 0.01;
    }
  };
}

let heartT = null;
function heartTex() {
  return (heartT = heartT || canvasTex(128, 128, (g, w) => {
    const s = 46, cx = w / 2, y = w / 2 + 4;
    const gr = g.createLinearGradient(0, 10, 0, w - 10);
    gr.addColorStop(0, '#ffb3cf'); gr.addColorStop(1, '#e0407f');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(cx, y + 0.9 * s);
    g.bezierCurveTo(cx - 0.2 * s, y + 0.7 * s, cx - s, y + 0.2 * s, cx - s, y - 0.3 * s);
    g.bezierCurveTo(cx - s, y - 0.8 * s, cx - 0.4 * s, y - s, cx, y - 0.5 * s);
    g.bezierCurveTo(cx + 0.4 * s, y - s, cx + s, y - 0.8 * s, cx + s, y - 0.3 * s);
    g.bezierCurveTo(cx + s, y + 0.2 * s, cx + 0.2 * s, y + 0.7 * s, cx, y + 0.9 * s); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(cx - 20, y - 22, 9, 6, -0.6, 0, Math.PI * 2); g.fill();
  }));
}

/* küçük kalpler yukarı süzülür */
export function hearts(scene, pos, opts = {}) {
  const n = opts.count || 7, size = opts.size || 0.018;
  const group = new THREE.Group();
  group.position.copy(pos);
  scene.add(group);
  const items = [];
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTex(), transparent: true, depthWrite: false }));
    items.push({ s, x: (Math.random() - 0.5) * 0.05, z: (Math.random() - 0.5) * 0.03, d: Math.random() * 0.35, sp: 0.7 + Math.random() * 0.5, ph: Math.random() * 6 });
    group.add(s);
  }
  return tween(opts.ms || 1500, (e, t) => {
    for (const it of items) {
      const k = Math.max(0, Math.min(1, (t - it.d) / (1 - it.d)));
      it.s.visible = k > 0;
      it.s.position.set(it.x + Math.sin(k * 6 + it.ph) * 0.006, k * 0.09 * it.sp, it.z);
      const sc = size * Math.min(1, k * 4) * (1 - k * 0.3);
      it.s.scale.set(sc, sc, 1);
      it.s.material.opacity = 1 - k * k;
    }
  }, ease.linear).then(() => { group.removeFromParent(); items.forEach((i) => i.s.material.dispose()); });
}
