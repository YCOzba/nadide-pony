/* Canlı ponyler: oyuncak canlanır, masada kendi kendine yaşar.
   Davranışlar: yürüme (tırıs), durup nefes alma, göz kırpma, bize bakma, sevinç zıplaması,
   birbirine yaklaşınca birlikte kutlama. Masanın sınırları ve eşyalardan kaçınır. */
import * as THREE from 'three';
import { buildToy } from './toy.js';
import { buildTail, buildMane, makeDecals, makeEyeDecals, setBlink } from './parts.js';
import { sparkleBurst, hearts } from './fx.js';
import { tween, ease } from './tween.js';

const Y0 = 0.003; // mat yüzeyi
const ZONES = {
  all: { x0: -0.37, x1: 0.37, z0: -0.17, z1: 0.2 },
  side: { x0: 0.19, x1: 0.37, z0: -0.12, z1: 0.07 } // süslerken ponyler kenara çekilir
};
const OBSTACLES = [
  { x: 0, z: -0.03, r: 0.165 }, // döner kaide
  { x: 0.4, z: 0.12, r: 0.05 }, // fırça kupası
  { x: 0.43, z: -0.18, r: 0.085 }, // boya kutuları
  { x: -0.47, z: -0.17, r: 0.1 } // makaralar
];
const PONY_R = 0.05;
// kameraya yaklaştıkça görüş daralır: öndeki ponyler kenarlardan taşmasın
const xMax = (z) => Math.min(0.37, 0.27 + (0.2 - z) * 0.45);
const SPEED = 0.05;

/* kaydedilmiş ayardan tam pony kur (oyuncak + parçalar) */
export function assemble(cfg) {
  const toy = buildToy(cfg.body);
  if (cfg.coat && cfg.coat.color) toy.setCoat(cfg.coat.color);
  if (cfg.tail) { const p = buildTail(cfg.tail.style, cfg.tail.color, toy.geom); toy.slots.tail.add(p); toy.setPart('tail', p); }
  if (cfg.mane) { const p = buildMane(cfg.mane.style, cfg.mane.color, toy.geom); toy.slots.mane.add(p); toy.setPart('mane', p); }
  if (cfg.eye) makeEyeDecals(toy, cfg.eye.style, cfg.eye.color);
  if (cfg.sticker) makeDecals(toy, cfg.sticker.style, cfg.sticker.color);
  return toy;
}

/* plastik oyuncak → yumuşak, kadifemsi canlı pony */
export function makeAlive(toy, ms = 900) {
  const coatMats = [toy.mats.coat, toy.mats.coatPlain, toy.mats.muzzle];
  const from = coatMats.map((m) => ({ r: m.roughness, c: m.clearcoat }));
  coatMats.forEach((m) => {
    m.sheenColor = new THREE.Color(m === toy.mats.coat ? toy.body.coat : m.color).lerp(new THREE.Color('#ffffff'), 0.55);
    m.sheenRoughness = 0.55;
  });
  const hair = [];
  ['tail', 'mane'].forEach((k) => toy.parts[k] && toy.parts[k].traverse((o) => { if (o.isMesh) hair.push(o.material); }));
  hair.forEach((m) => { m.sheenColor = m.color.clone().lerp(new THREE.Color('#ffffff'), 0.5); });
  const seam = toy.mats.seam;
  seam.transparent = true;
  toy.maneSockets.forEach((s) => (s.visible = false));
  if (toy.parts.tail) toy.tailSocket.children.forEach((c) => { if (c.isMesh) c.visible = false; });
  return tween(Math.max(1, ms), (e) => {
    coatMats.forEach((m, i) => {
      m.roughness = from[i].r + (0.66 - from[i].r) * e;
      m.clearcoat = from[i].c * (1 - e) + 0.06 * e;
      m.sheen = e;
    });
    hair.forEach((m) => { m.roughness = 0.3 + 0.25 * e; m.clearcoat = 0.7 - 0.5 * e; m.sheen = 0.8 * e; });
    seam.opacity = 1 - e;
  }, ease.inOut).then(() => {
    toy.root.traverse((o) => { if (o.isMesh && o.material === seam) o.visible = false; });
  });
}

export function createLife({ engine, layer, audio, reduced }) {
  const { scene, camera } = engine;
  const ponies = [];
  let zone = ZONES.all;

  const rand = (a, b) => a + Math.random() * (b - a);
  const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const faceTo = (dx, dz) => Math.atan2(-dz, dx); // pony +x yönüne bakar

  function freeSpot(avoidSelf) {
    for (let i = 0; i < 40; i++) {
      const z = rand(zone.z0, zone.z1), xm = xMax(z);
      const x = rand(Math.max(zone.x0, -xm), Math.min(zone.x1, xm));
      if (OBSTACLES.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + PONY_R)) continue;
      if (ponies.some((p) => p !== avoidSelf && Math.hypot(x - p.x, z - p.z) < PONY_R * 2.2)) continue;
      return { x, z };
    }
    return { x: (zone.x0 + zone.x1) / 2, z: (zone.z0 + zone.z1) / 2 };
  }

  function add(toy, cfg, opts = {}) {
    const p = {
      toy, cfg,
      x: opts.x ?? 0, z: opts.z ?? 0.15, heading: opts.heading ?? rand(-Math.PI, Math.PI),
      state: 'idle', timer: rand(0.5, 2), target: null, speed: 0, phase: 0,
      hopT: -1, hopH: 0.03, blink: rand(1, 4), blinkT: -1, seed: Math.random() * 10, cool: 3, look: 0
    };
    if (opts.random) { const s = freeSpot(p); p.x = s.x; p.z = s.z; }
    layer.add(toy.root);
    ponies.push(p);
    apply(p, 0, 0);
    return p;
  }

  function choose(p) {
    const r = Math.random();
    if (r < 0.45) { p.state = 'walk'; p.target = freeSpot(p); p.timer = 9; }
    else if (r < 0.7) { p.state = 'idle'; p.timer = rand(1.2, 3.2); }
    else if (r < 0.87) { p.state = 'look'; p.timer = rand(1.6, 2.8); }
    else hop(p, false);
  }

  function hop(p, happy) {
    if (p.hopT >= 0) return;
    p.state = 'hop';
    p.hopT = 0;
    p.hopH = happy ? 0.045 : 0.028;
    p.hops = happy ? 2 : 1;
    p.timer = 0.6 * p.hops + 0.2;
    audio.play(happy ? 'boing' : 'hoof');
  }

  function poke(p) {
    hop(p, true);
    const v = p.toy.root.localToWorld(new THREE.Vector3(p.toy.geom.hx, p.toy.height * 0.9, 0));
    hearts(scene, v, { count: 7 });
    audio.play('giggle');
  }

  function update(dt, t) {
    const camYaw = (p) => faceTo(camera.position.x - p.x, camera.position.z - p.z);
    for (const p of ponies) {
      p.timer -= dt;
      p.cool -= dt;
      let wantSpeed = 0, wantHead = null;
      if (p.state === 'walk') {
        const dx = p.target.x - p.x, dz = p.target.z - p.z, d = Math.hypot(dx, dz);
        wantHead = faceTo(dx, dz);
        const facing = Math.abs(angDiff(p.heading, wantHead)) < 0.9;
        wantSpeed = facing ? SPEED * (reduced ? 0.6 : 1) * Math.min(1, d / 0.03 + 0.3) : SPEED * 0.15;
        if (d < 0.012 || p.timer <= 0) choose(p);
      } else if (p.state === 'look') {
        wantHead = camYaw(p);
        if (p.timer <= 0) choose(p);
      } else if (p.state === 'idle') {
        if (p.timer <= 0) choose(p);
      } else if (p.state === 'hop') {
        if (p.timer <= 0) { p.state = 'idle'; p.timer = rand(0.6, 1.6); }
      }
      if (wantHead !== null) {
        const da = angDiff(p.heading, wantHead), maxT = 2.6 * dt;
        p.heading += Math.max(-maxT, Math.min(maxT, da));
      }
      p.speed += (wantSpeed - p.speed) * Math.min(1, dt * 4);
      p.x += Math.cos(p.heading) * p.speed * dt;
      p.z -= Math.sin(p.heading) * p.speed * dt;
      p.phase += dt * p.speed * 380;

      // sınırlar, eşyalar, diğer ponyler
      for (const o of OBSTACLES) {
        const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), min = o.r + PONY_R;
        if (d < min && d > 1e-5) { p.x = o.x + (dx / d) * min; p.z = o.z + (dz / d) * min; }
      }
      p.z = Math.max(ZONES.all.z0, Math.min(ZONES.all.z1, p.z));
      const xm = xMax(p.z);
      p.x = Math.max(-xm, Math.min(xm, p.x));

      if (p.hopT >= 0) {
        p.hopT += dt / 0.6;
        if (p.hopT >= p.hops) { p.hopT = -1; audio.play('hoof'); }
      }
      // göz kırpma
      p.blink -= dt;
      if (p.blink <= 0 && p.blinkT < 0) { p.blinkT = 0; p.blink = rand(2.5, 6); }
      if (p.blinkT >= 0) { p.blinkT += dt / 0.16; if (p.blinkT >= 1) p.blinkT = -1; }
      apply(p, dt, t);
    }
    // ayrışma + kutlama
    for (let i = 0; i < ponies.length; i++) for (let j = i + 1; j < ponies.length; j++) {
      const a = ponies[i], b = ponies[j];
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-5, min = PONY_R * 2;
      if (d < min) {
        const push = (min - d) / 2;
        a.x -= (dx / d) * push; a.z -= (dz / d) * push;
        b.x += (dx / d) * push; b.z += (dz / d) * push;
        if (a.state === 'walk' && Math.random() < 0.02) a.target = freeSpot(a);
      }
      if (d < 0.16 && a.cool <= 0 && b.cool <= 0 && a.state !== 'walk' && b.state !== 'walk' && Math.random() < dt * 0.6) {
        a.cool = b.cool = rand(10, 16);
        a.heading = faceTo(dx, dz); b.heading = faceTo(-dx, -dz);
        hop(a, true); setTimeout(() => hop(b, true), 180);
        const mid = new THREE.Vector3((a.x + b.x) / 2, 0.15, (a.z + b.z) / 2);
        hearts(scene, mid, { count: 6, size: 0.016 });
        audio.play('sparkle');
      }
    }
  }

  const v3 = new THREE.Vector3();
  function apply(p, dt, t) {
    const r = p.toy.root, toy = p.toy;
    const moving = Math.min(1, p.speed / SPEED);
    let y = Y0 + Math.abs(Math.sin(p.phase)) * 0.004 * moving;
    let sq = 0;
    if (p.hopT >= 0) {
      const k = p.hopT % 1;
      y += Math.sin(k * Math.PI) * p.hopH;
      sq = k < 0.12 ? -(0.12 - k) * 0.8 : k > 0.88 ? -(k - 0.88) * 0.8 : Math.sin(k * Math.PI) * 0.05;
    }
    if (toy.rigid) {
      // tek parça model: tıpış tıpış zıplayarak ve iki yana sallanarak yürür
      y += Math.abs(Math.sin(p.phase)) * 0.006 * moving;
    }
    r.position.set(p.x, y, p.z);
    r.rotation.y = p.heading;
    if (toy.rigid) {
      r.rotation.x = Math.sin(p.phase) * 0.07 * moving;
      r.rotation.z = Math.cos(p.phase * 2) * 0.03 * moving + (p.state === 'look' ? Math.sin(t * 1.3 + p.seed) * 0.05 : 0);
    }
    const breath = Math.sin(t * 2.2 + p.seed) * 0.012 * (1 - moving);
    r.scale.set(1 - sq * 0.5, 1 + sq + breath, 1 - sq * 0.5);
    // bacaklar: çapraz çiftler birlikte (tırıs)
    const amp = 0.55 * moving, s = Math.sin(p.phase) * amp;
    const tuck = p.hopT >= 0 ? Math.sin((p.hopT % 1) * Math.PI) * 0.5 : 0;
    toy.legs[0].rotation.z = s + tuck; toy.legs[3].rotation.z = s - tuck;
    toy.legs[1].rotation.z = -s + tuck; toy.legs[2].rotation.z = -s - tuck;
    // kafa: yürürken başını sallar, bakarken hafifçe yana eğer
    const lookTilt = p.state === 'look' ? Math.sin(t * 1.3 + p.seed) * 0.12 : 0;
    if (!toy.rigid) {
      toy.head.rotation.z = Math.sin(p.phase * 2) * 0.05 * moving + Math.sin(t * 0.9 + p.seed) * 0.03;
      toy.head.rotation.x = lookTilt;
    }
    // kuyruk sallanır
    toy.slots.tail.rotation.y = Math.sin(t * (3 + moving * 4) + p.seed) * (0.2 + moving * 0.25);
    // göz kırpma
    setBlink(toy, p.blinkT > 0.15 && p.blinkT < 0.85);
  }

  return {
    ponies,
    add,
    poke,
    hop,
    update,
    freeSpot: () => freeSpot(null),
    setZone(name) {
      zone = ZONES[name] || ZONES.all;
      for (const p of ponies) {
        const out = p.x < zone.x0 || p.x > zone.x1 || p.z < zone.z0 || p.z > zone.z1;
        if (out || name === 'all') { p.state = 'walk'; p.target = freeSpot(p); p.timer = 12; }
      }
    },
    roots: () => ponies.map((p) => p.toy.root),
    find(obj) {
      while (obj) { const p = ponies.find((q) => q.toy.root === obj); if (p) return p; obj = obj.parent; }
      return null;
    }
  };
}

/* oyuncak kaideden hoplayıp masaya iner → canlı pony olarak listeye girer */
export async function hopOffTurntable(life, toy, cfg, { engine, layer, audio, reduced }) {
  const r = toy.root;
  layer.attach(r); // dünyadaki yerini koruyarak kaideden ayır
  const p0 = r.position.clone();
  const land = life.freeSpot();
  const dx = land.x - p0.x, dz = land.z - p0.z;
  const h0 = r.rotation.y, h1 = Math.atan2(-dz, dx);
  const dh = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0));
  // önce dön, sonra zıpla
  await tween(reduced ? 1 : 420, (e) => (r.rotation.y = h0 + dh * e), ease.inOut);
  audio.play('boing');
  await tween(reduced ? 1 : 820, (e, t) => {
    r.position.set(p0.x + dx * e, p0.y + (Y0 - p0.y) * e + Math.sin(t * Math.PI) * 0.09, p0.z + dz * e);
    const k = Math.sin(t * Math.PI);
    r.scale.set(1 - k * 0.04, 1 + k * 0.08, 1 - k * 0.04);
    toy.legs.forEach((l, i) => (l.rotation.z = (i < 2 ? -1 : 1) * k * 0.5));
  }, ease.linear);
  audio.play('hoof');
  sparkleBurst(engine.scene, new THREE.Vector3(land.x, 0.01, land.z), { count: 10, spread: 0.05, size: 0.012 });
  return life.add(toy, cfg, { x: land.x, z: land.z, heading: h0 + dh });
}
