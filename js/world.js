/* Oda, masa, eşyalar ve ışıklar. Birim: metre. Masa üstü y = 0, duvar z = -0.42, biz +z tarafındayız. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from './config.js';
import * as T from './assets.js';

const C = CONFIG.colors;
const WALL_Z = -0.42;

/* ------------------------------ malzemeler ------------------------------ */
export function makeMaterials(A) {
  const M = {};
  M.brass = new THREE.MeshStandardMaterial({ color: C.brass, metalness: 1, roughness: 0.3 });
  M.brassDark = new THREE.MeshStandardMaterial({ color: '#8a6a32', metalness: 1, roughness: 0.42 });
  M.steel = new THREE.MeshStandardMaterial({ color: '#cfd3da', metalness: 1, roughness: 0.22 });
  M.tin = new THREE.MeshStandardMaterial({ color: '#d9dce2', metalness: 1, roughness: 0.35 });
  M.dark = new THREE.MeshStandardMaterial({ color: '#2a1a20', roughness: 0.6 });
  M.wire = new THREE.MeshStandardMaterial({ color: '#3a2a22', roughness: 0.7 });
  M.ceramic = (col) => new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  M.cloth = (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.88 });
  M.paper = (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.92 });
  M.plastic = (col, r = 0.35) => new THREE.MeshPhysicalMaterial({ color: col, roughness: r, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  M.glass = (tint = '#ffffff') => new THREE.MeshPhysicalMaterial({
    color: tint, roughness: 0.04, transmission: 1, thickness: 0.004, ior: 1.45, specularIntensity: 1
  });
  M.woodFine = (col) => new THREE.MeshStandardMaterial({ color: col, ...T.rep(A.wood, 0.4, 0.4), roughness: 0.75 });
  M.leather = (col) => new THREE.MeshStandardMaterial({ color: col, ...T.rep(A.leather, 1.2, 1.2) });
  return M;
}

const shadowAll = (o, cast = true, recv = true) => o.traverse((m) => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = recv; } });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
const cyl = (rt, rb, h, seg = 40) => new THREE.CylinderGeometry(rt, rb, h, seg);

/* ================================ DÜNYA ================================ */
export function buildWorld(engine, A) {
  const { scene, renderer } = engine;
  const M = makeMaterials(A);
  scene.environment = A.env;
  scene.environmentIntensity = A.envIsRoom ? 0.16 : 0.38;

  const root = new THREE.Group();
  scene.add(root);

  /* ------------------------------ duvar ------------------------------ */
  const wallMat = new THREE.MeshStandardMaterial({ color: C.wall, ...T.rep(A.plaster, 3, 1.5) });
  wallMat.normalScale.set(0.6, 0.6);
  const wall = mesh(new THREE.PlaneGeometry(4, 2), wallMat, 0, 0.9, WALL_Z);
  wall.receiveShadow = true;
  root.add(wall);
  // duvar dibi süpürgelik
  const rail = mesh(new RoundedBoxGeometry(4, 0.03, 0.012, 2, 0.004), M.woodFine('#6e3a2c'), 0, 0.01, WALL_Z + 0.006);
  root.add(rail);

  /* ------------------------------ masa ------------------------------ */
  const dw = T.rep(A.wood, 2.2, 1.1);
  const deskMat = new THREE.MeshStandardMaterial({ map: dw.map, normalMap: dw.normalMap, roughness: 0.62 });
  deskMat.color.setRGB(1.5, 1.36, 1.26);
  deskMat.normalScale.set(0.5, 0.5);
  const desk = mesh(new RoundedBoxGeometry(1.9, 0.04, 0.9, 3, 0.008), deskMat, 0, -0.02, 0.03);
  desk.receiveShadow = true;
  root.add(desk);

  /* ------------------------------ ışıklar ------------------------------ */
  const hemi = new THREE.HemisphereLight('#ffd9c8', '#3a1f26', 0.7);
  scene.add(hemi);

  // ilmik peri ışıkları (odak dışında bokeh olur)
  const fairy = fairyLights(M);
  root.add(fairy.group);

  /* ------------------------------ masa lambası ------------------------------ */
  const lamp = deskLamp(M);
  lamp.group.position.set(-0.52, 0, -0.27);
  lamp.group.rotation.y = -0.42;
  root.add(lamp.group);
  scene.add(lamp.spot.target);

  /* ------------------------------ setler ------------------------------ */
  const deskSet = buildDeskSet(M, A);
  const workSet = buildWorkshopSet(M, A);
  root.add(deskSet.group, workSet.group);
  shadowAll(root);
  wall.castShadow = false; desk.castShadow = false;

  // atölye üst ışığı (kaideye düşen spot)
  const top = new THREE.SpotLight('#ffe2bf', 0, 0, 0.42, 0.75, 2);
  top.position.set(0.05, 0.75, 0.18);
  top.target.position.set(0, 0, -0.03);
  top.castShadow = true;
  top.shadow.mapSize.set(2048, 2048);
  top.shadow.bias = -0.0004;
  top.shadow.normalBias = 0.01;
  top.shadow.camera.near = 0.1; top.shadow.camera.far = 2;
  scene.add(top, top.target);

  let mode = 'desk';
  function setMode(m) {
    mode = m;
    deskSet.group.visible = m === 'desk';
    workSet.group.visible = m !== 'desk';
    fairy.setMode(m);
    if (m === 'desk') {
      lamp.spot.target.position.set(0.02, 0, 0.02);
      lamp.spot.intensity = 1.1;
      top.intensity = 0;
      hemi.intensity = 0.7;
    } else {
      lamp.spot.target.position.set(-0.16, 0, 0.05);
      lamp.spot.intensity = 0.45;
      top.intensity = 0.75;
      hemi.intensity = 0.6;
    }
  }
  setMode('desk');

  function update(dt, t) {
    fairy.update(t);
    deskSet.update(t);
    lamp.update(t);
  }

  return { root, M, setMode, update, turntable: workSet.turntable, toyMount: workSet.toyMount, wall, desk };
}

/* ============================ peri ışıkları ============================ */
function fairyLights(M) {
  const group = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, x = -1.0 + t * 2.0;
    const y = 0.27 - 0.045 * Math.pow(Math.abs(Math.sin(t * Math.PI * 3)), 1.2);
    pts.push(new THREE.Vector3(x, y, WALL_Z + 0.008));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 400, 0.0009, 6), M.wire));
  const bulbs = [];
  const geo = new THREE.SphereGeometry(0.0055, 16, 12);
  geo.scale(1, 1.4, 1);
  const n = 46;
  for (let i = 1; i < n; i++) {
    const p = curve.getPointAt(i / n);
    const col = new THREE.Color(C.fairy[i % C.fairy.length]);
    const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 3, roughness: 0.3 });
    const b = new THREE.Mesh(geo, mat);
    b.position.set(p.x, p.y - 0.008, p.z + 0.004);
    group.add(b);
    bulbs.push({ mat, ph: Math.random() * 6.28, sp: 0.6 + Math.random() * 1.2 });
  }
  let boost = 1;
  return {
    group,
    setMode(m) { boost = m === 'desk' ? 1 : 0.8; },
    update(t) { for (const b of bulbs) b.mat.emissiveIntensity = boost * (2.2 + 1.6 * (0.5 + 0.5 * Math.sin(t * b.sp + b.ph))); }
  };
}

/* ============================ masa lambası ============================ */
function deskLamp(M) {
  const g = new THREE.Group();
  const shadeMat = new THREE.MeshPhysicalMaterial({ color: C.lampShade, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15, side: THREE.FrontSide });
  const innerMat = new THREE.MeshStandardMaterial({ color: '#fff1dc', emissive: '#ffe2b8', emissiveIntensity: 0.3, side: THREE.BackSide });
  g.add(mesh(cyl(0.062, 0.07, 0.014, 64), M.brass, 0, 0.007, 0));
  g.add(mesh(cyl(0.05, 0.062, 0.006, 64), M.brassDark, 0, 0.017, 0));
  g.add(mesh(cyl(0.006, 0.007, 0.2, 24), M.brass, 0, 0.115, 0));
  g.add(mesh(new THREE.SphereGeometry(0.011, 24, 16), M.brass, 0, 0.215, 0));
  // kol
  const a = new THREE.Vector3(0, 0.215, 0), b = new THREE.Vector3(0.15, 0.285, 0);
  const arm = mesh(cyl(0.0055, 0.0055, a.distanceTo(b), 20), M.brass);
  arm.position.copy(a).add(b).multiplyScalar(0.5);
  arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.add(arm);
  g.add(mesh(new THREE.SphereGeometry(0.009, 20, 14), M.brass, b.x, b.y, b.z));
  // abajur (kubbe)
  const prof = [[0.0001, 0.032], [0.012, 0.031], [0.024, 0.024], [0.036, 0.01], [0.048, -0.012], [0.056, -0.036], [0.058, -0.042]].map(([x, y]) => new THREE.Vector2(x, y));
  const shadeGeo = new THREE.LatheGeometry(prof, 64);
  const shade = new THREE.Group();
  shade.position.copy(b);
  shade.rotation.z = 0.78;
  shade.add(new THREE.Mesh(shadeGeo, shadeMat), new THREE.Mesh(shadeGeo, innerMat));
  const rim = mesh(new THREE.TorusGeometry(0.058, 0.0022, 10, 64), M.brass, 0, -0.042, 0);
  rim.rotation.x = Math.PI / 2;
  shade.add(rim);
  const bulb = mesh(new THREE.SphereGeometry(0.014, 24, 16), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff0d0', emissiveIntensity: 1.4 }), 0, -0.012, 0);
  shade.add(bulb);
  g.add(shade);

  const spot = new THREE.SpotLight(C.lampLight, 1.1, 0, 0.75, 0.8, 2);
  spot.position.set(0, -0.02, 0);
  shade.add(spot);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.01;
  spot.shadow.camera.near = 0.03; spot.shadow.camera.far = 2;
  spot.shadow.radius = 4;

  return { group: g, spot, update() {} };
}

/* ============================ MASA SETİ (sahne 1) ============================ */
function buildDeskSet(M, A) {
  const group = new THREE.Group();
  const updaters = [];

  // kitap yığını + mum
  const books = new THREE.Group();
  const bk = (w, h, d, col, y, rot) => {
    const b = new THREE.Group();
    const cover = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.002), [
      M.cloth(col), M.cloth(col), M.cloth(col), M.cloth(col),
      new THREE.MeshStandardMaterial({ map: T.bookTex(col), roughness: 0.85 }), M.cloth(col)
    ]);
    b.add(cover);
    b.add(mesh(new THREE.BoxGeometry(w - 0.006, h - 0.004, d - 0.004), M.paper('#f3ead8'), 0.004, 0, 0));
    b.position.y = y; b.rotation.y = rot;
    books.add(b);
  };
  bk(0.17, 0.028, 0.12, C.books[0], 0.014, 0.05);
  bk(0.15, 0.024, 0.11, C.books[1], 0.04, -0.06);
  bk(0.135, 0.022, 0.1, C.books[3], 0.063, 0.1);
  const candle = makeCandle(M);
  candle.group.position.set(0.0, 0.074, 0);
  books.add(candle.group);
  updaters.push(candle.update);
  books.position.set(0.46, 0, -0.27);
  books.rotation.y = -0.25;
  group.add(books);

  // sukulent saksısı
  const succ = new THREE.Group();
  const pot = new THREE.LatheGeometry([[0, 0], [0.032, 0], [0.036, 0.004], [0.041, 0.05], [0.044, 0.052], [0.044, 0.056], [0.038, 0.056], [0.036, 0.052]].map(([x, y]) => new THREE.Vector2(x, y)), 48);
  succ.add(new THREE.Mesh(pot, M.ceramic(C.glaze)));
  succ.add(mesh(cyl(0.036, 0.036, 0.004, 32), M.cloth('#3a2418'), 0, 0.05, 0));
  const leafGeo = new THREE.SphereGeometry(1, 16, 12);
  const leafMat = M.plastic(C.succulent, 0.55);
  const leafMat2 = M.plastic('#a9c9a0', 0.55);
  for (let ring = 0; ring < 3; ring++) {
    const n = [11, 8, 5][ring], R = [0.026, 0.016, 0.007][ring], L = [0.022, 0.017, 0.012][ring];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.4;
      const l = new THREE.Mesh(leafGeo, ring === 1 ? leafMat2 : leafMat);
      l.scale.set(L, L * 0.32, L * 0.55);
      l.position.set(Math.cos(a) * R, 0.056 + ring * 0.007, Math.sin(a) * R);
      l.rotation.set(0, -a, 0.35 + ring * 0.25);
      succ.add(l);
    }
  }
  succ.position.set(0.25, 0, -0.34);
  group.add(succ);

  // fırça kupası
  group.add(brushCup(M, 0.38, 0.1));

  // deri ajanda + dolma kalem
  const journal = new THREE.Group();
  const jMat = M.leather(C.journal);
  journal.add(mesh(new RoundedBoxGeometry(0.15, 0.02, 0.2, 3, 0.004), jMat, 0, 0.01, 0));
  journal.add(mesh(new THREE.BoxGeometry(0.144, 0.016, 0.192), M.paper('#f6eedd'), 0.004, 0.01, 0));
  journal.add(mesh(new THREE.BoxGeometry(0.008, 0.0205, 0.201), M.cloth('#5e2433'), 0.05, 0.0101, 0));
  const ribbonB = mesh(new THREE.BoxGeometry(0.006, 0.0008, 0.04), M.cloth(C.ribbon), -0.02, 0.0005, 0.115);
  journal.add(ribbonB);
  journal.position.set(-0.34, 0, 0.16);
  journal.rotation.y = 0.32;
  group.add(journal);

  const pen = new THREE.Group();
  const barrel = mesh(new THREE.CapsuleGeometry(0.0055, 0.1, 8, 24), M.ceramic('#5b2238'));
  barrel.rotation.z = Math.PI / 2;
  pen.add(barrel);
  const band = mesh(cyl(0.006, 0.006, 0.006, 24), M.brass, -0.015, 0, 0); band.rotation.z = Math.PI / 2; pen.add(band);
  const nib = mesh(new THREE.ConeGeometry(0.0045, 0.022, 20), M.brass, 0.068, 0, 0); nib.rotation.z = -Math.PI / 2; pen.add(nib);
  const clip = mesh(new THREE.BoxGeometry(0.04, 0.002, 0.0025), M.brass, -0.03, 0.0058, 0); pen.add(clip);
  pen.position.set(-0.24, 0.0056, 0.22);
  pen.rotation.y = 0.5;
  group.add(pen);

  // gül yaprakları
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0); petalShape.bezierCurveTo(0.009, 0.004, 0.011, 0.016, 0, 0.022); petalShape.bezierCurveTo(-0.011, 0.016, -0.009, 0.004, 0, 0);
  const petalGeo = new THREE.ShapeGeometry(petalShape, 10);
  const rnd = T.rng(17);
  for (let i = 0; i < 14; i++) {
    const p = new THREE.Mesh(petalGeo, new THREE.MeshStandardMaterial({ color: C.petals[i % 3], roughness: 0.55, side: THREE.DoubleSide }));
    const ang = rnd() * 6.28, r = 0.12 + rnd() * 0.2;
    p.position.set(Math.cos(ang) * r * 1.4, 0.0012 + i * 0.00005, 0.02 + Math.sin(ang) * r * 0.6);
    p.rotation.set(-Math.PI / 2 + (rnd() - 0.5) * 0.3, 0, rnd() * 6.28);
    group.add(p);
  }

  // duvar: oval gül tablosu
  const frame = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.007, 20, 80), M.brass);
  ring.scale.set(1, 1.25, 0.6);
  frame.add(ring);
  const art = mesh(new THREE.CircleGeometry(0.06, 64), new THREE.MeshStandardMaterial({ map: T.roseArtTex(), roughness: 0.45 }), 0, 0, -0.002);
  art.scale.set(1, 1.25, 1);
  frame.add(art);
  frame.position.set(-0.36, 0.17, WALL_Z + 0.012);
  group.add(frame);

  // duvar rafı (kitaplar + cam fanus)
  group.add(wallShelf(M, 0.42, 0.12, (shelf) => {
    const cols = C.books;
    let x = -0.12;
    [[0.018, 0.075, 0], [0.014, 0.085, 1], [0.02, 0.07, 3], [0.016, 0.065, 2]].forEach(([w, h, ci], i) => {
      const b = mesh(new RoundedBoxGeometry(w, h, 0.05, 2, 0.0015), M.cloth(cols[ci]), x + w / 2, h / 2, 0);
      if (i === 3) { b.rotation.z = -0.25; b.position.x += 0.01; }
      shelf.add(b);
      x += w + 0.002;
    });
    const dome = new THREE.Group();
    dome.add(mesh(cyl(0.028, 0.03, 0.008, 40), M.woodFine('#7a4a34'), 0, 0.004, 0));
    const glass = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.03, 12, 32), M.glass('#fff6f8'));
    glass.position.y = 0.035;
    dome.add(glass);
    dome.add(mesh(new THREE.SphereGeometry(0.006, 16, 12), M.brass, 0, 0.078, 0));
    const rose = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const p = mesh(new THREE.SphereGeometry(0.007, 12, 10), M.cloth(i < 3 ? '#c9617f' : '#e48aa2'));
      const a = i * 0.9;
      p.position.set(Math.cos(a) * 0.004 * (i > 2 ? 1.4 : 0.5), 0.034 + (i > 2 ? 0 : 0.003), Math.sin(a) * 0.004 * (i > 2 ? 1.4 : 0.5));
      p.scale.set(1, 0.8, 1);
      rose.add(p);
    }
    rose.add(mesh(cyl(0.0012, 0.0012, 0.026, 8), M.cloth('#5f7d5c'), 0, 0.02, 0));
    dome.add(rose);
    dome.position.set(0.07, 0, 0);
    shelf.add(dome);
  }));

  return { group, update: (t) => updaters.forEach((u) => u(t)) };
}

/* ========================= ATÖLYE SETİ (sahne 3) ========================= */
function buildWorkshopSet(M, A) {
  const group = new THREE.Group();

  // kesim matı
  const mat = mesh(new RoundedBoxGeometry(0.9, 0.003, 0.56, 2, 0.0012), new THREE.MeshStandardMaterial({ map: T.cuttingMatTex(), roughness: 0.75 }), 0, 0.0015, 0.04);
  group.add(mat);

  // döner kaide
  const turntable = new THREE.Group();
  const base = mesh(cyl(0.13, 0.136, 0.022, 96), new THREE.MeshStandardMaterial({ ...T.rep(A.wood, 0.5, 0.25), color: '#a8674a' }), 0, 0.011, 0);
  turntable.add(base);
  const brassRing = mesh(new THREE.TorusGeometry(0.1305, 0.0025, 12, 120), M.brass, 0, 0.022, 0);
  brassRing.rotation.x = Math.PI / 2;
  turntable.add(brassRing);
  const velvet = mesh(cyl(0.118, 0.118, 0.004, 96), new THREE.MeshStandardMaterial({ ...T.rep(A.velvet, 1.5, 1.5), color: C.velvet }), 0, 0.024, 0);
  turntable.add(velvet);
  const spin = new THREE.Group(); // oyuncak bununla döner
  spin.position.y = 0.026;
  turntable.add(spin);
  turntable.position.set(0, 0.003, -0.03);
  group.add(turntable);

  // boya kutuları
  const tins = new THREE.Group();
  C.paints.forEach((col, i) => {
    const tg = new THREE.Group();
    const label = new THREE.MeshStandardMaterial({ map: T.paintLabelTex(col, CONFIG.texts.paintNames[i], i + 1), roughness: 0.6 });
    tg.add(mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.026, 48, 1, true), label, 0, 0.013, 0));
    tg.add(mesh(cyl(0.0215, 0.0215, 0.004, 48), M.tin, 0, 0.002, 0));
    tg.add(mesh(cyl(0.0218, 0.0218, 0.004, 48), M.plastic(col, 0.3), 0, 0.028, 0));
    tg.add(mesh(cyl(0.012, 0.012, 0.0012, 32), M.tin, 0, 0.0306, 0));
    const a = i * 0.6;
    tg.position.set((i % 3) * 0.05 + (i > 2 ? 0.025 : 0), 0, i > 2 ? 0.045 : 0);
    tg.rotation.y = a;
    tins.add(tg);
  });
  tins.position.set(0.36, 0.003, -0.2);
  group.add(tins);

  // çelik cetvel
  const ruler = mesh(new THREE.BoxGeometry(0.3, 0.0015, 0.028), [M.steel, M.steel, new THREE.MeshStandardMaterial({ map: T.rulerTex(), metalness: 0.8, roughness: 0.3 }), M.steel, M.steel, M.steel], -0.06, 0.004, -0.2);
  ruler.rotation.y = 0.04;
  group.add(ruler);

  // maket bıçağı
  const knife = new THREE.Group();
  const handle = mesh(cyl(0.0042, 0.0042, 0.1, 24), M.steel); handle.rotation.z = Math.PI / 2; knife.add(handle);
  for (let i = 0; i < 12; i++) { const r = mesh(new THREE.TorusGeometry(0.0043, 0.0006, 6, 20), M.brassDark, -0.03 + i * 0.004, 0, 0); r.rotation.y = Math.PI / 2; knife.add(r); }
  const collet = mesh(new THREE.ConeGeometry(0.0048, 0.012, 24), M.brass, 0.056, 0, 0); collet.rotation.z = -Math.PI / 2; knife.add(collet);
  const bladeShape = new THREE.Shape(); bladeShape.moveTo(0, -0.002); bladeShape.lineTo(0.02, 0.0); bladeShape.lineTo(0.0, 0.004); bladeShape.lineTo(0, -0.002);
  const blade = mesh(new THREE.ShapeGeometry(bladeShape), new THREE.MeshStandardMaterial({ color: '#eef1f5', metalness: 1, roughness: 0.12, side: THREE.DoubleSide }), 0.062, 0, 0);
  knife.add(blade);
  knife.position.set(-0.28, 0.0075, 0.2);
  knife.rotation.y = 0.35;
  group.add(knife);

  // cımbız
  const tw = new THREE.Group();
  [-1, 1].forEach((s) => { const arm = mesh(new THREE.BoxGeometry(0.09, 0.0015, 0.004), M.steel, 0, 0, s * 0.0035); arm.rotation.y = s * 0.05; tw.add(arm); });
  tw.position.set(-0.36, 0.0045, 0.1);
  tw.rotation.y = -0.6;
  group.add(tw);

  // deri alet rulosu
  const roll = new THREE.Group();
  roll.add(mesh(new RoundedBoxGeometry(0.24, 0.004, 0.13, 2, 0.0015), M.leather(C.leather), 0, 0.002, 0));
  roll.add(mesh(new RoundedBoxGeometry(0.24, 0.006, 0.06, 2, 0.002), M.leather('#6a2c38'), 0, 0.005, 0.035));
  [[-0.09, '#e48aa2'], [-0.045, '#e7c27a'], [0, '#b49ad6'], [0.045, '#94c9ab']].forEach(([x, col]) => {
    const br = new THREE.Group();
    br.add(mesh(cyl(0.0028, 0.0035, 0.09, 16), M.woodFine('#d8b089'), 0, 0, 0));
    br.add(mesh(cyl(0.003, 0.003, 0.012, 16), M.brass, 0, 0.05, 0));
    br.add(mesh(new THREE.ConeGeometry(0.003, 0.012, 16), M.cloth(col), 0, 0.062, 0));
    br.rotation.x = -Math.PI / 2 + 0.02;
    br.position.set(x, 0.008, 0.0);
    roll.add(br);
  });
  roll.position.set(-0.46, 0.003, 0.22);
  roll.rotation.y = 0.15;
  group.add(roll);

  // makara standı
  const spools = new THREE.Group();
  spools.add(mesh(new RoundedBoxGeometry(0.2, 0.012, 0.05, 2, 0.003), M.woodFine('#9a6a45'), 0, 0.006, 0));
  C.spools.forEach((col, i) => {
    const sp = new THREE.Group();
    sp.add(mesh(cyl(0.017, 0.017, 0.004, 32), M.woodFine('#d8b089'), 0, 0.002, 0));
    sp.add(mesh(cyl(0.013, 0.013, 0.03, 32), M.cloth(col), 0, 0.019, 0));
    sp.add(mesh(cyl(0.017, 0.017, 0.004, 32), M.woodFine('#d8b089'), 0, 0.036, 0));
    sp.position.set(-0.07 + i * 0.047, 0.012, 0);
    spools.add(sp);
  });
  spools.position.set(-0.47, 0.003, -0.17);
  spools.rotation.y = 0.35;
  group.add(spools);

  // çekmeceli küçük dolap
  const chest = new THREE.Group();
  const woodM = new THREE.MeshStandardMaterial({ ...T.rep(A.wood, 0.4, 0.4), color: '#b07a55' });
  chest.add(mesh(new RoundedBoxGeometry(0.2, 0.14, 0.11, 2, 0.003), woodM, 0, 0.07, 0));
  const names = ['Göz', 'Yele', 'Kuyruk', 'Yıldız', 'Kalp', 'Boncuk'];
  for (let r = 0; r < 2; r++) for (let c2 = 0; c2 < 3; c2++) {
    const x = -0.064 + c2 * 0.064, y = 0.035 + r * 0.065;
    chest.add(mesh(new RoundedBoxGeometry(0.058, 0.056, 0.006, 2, 0.002), woodM, x, y, 0.056));
    const lab = mesh(new THREE.PlaneGeometry(0.03, 0.011), new THREE.MeshStandardMaterial({ map: T.labelTex(names[r * 3 + c2]), roughness: 0.7 }), x, y + 0.012, 0.0594);
    chest.add(lab);
    const pull = mesh(new THREE.TorusGeometry(0.006, 0.0014, 8, 20, Math.PI), M.brass, x, y - 0.01, 0.06);
    pull.rotation.z = Math.PI;
    chest.add(pull);
  }
  chest.position.set(0.47, 0, -0.33);
  chest.rotation.y = -0.2;
  group.add(chest);

  group.add(brushCup(M, 0.4, 0.12));

  // duvar: delikli pano, tabela, kavanoz rafı
  const peg = new THREE.Group();
  peg.add(mesh(new RoundedBoxGeometry(0.34, 0.19, 0.008, 2, 0.002), new THREE.MeshStandardMaterial({ map: T.pegboardTex(), roughness: 0.85 })));
  const frameM = M.woodFine('#7a4a34');
  [[0, 0.098, 0.35, 0.008], [0, -0.098, 0.35, 0.008], [-0.173, 0, 0.008, 0.2], [0.173, 0, 0.008, 0.2]].forEach(([x, y, w, h]) => peg.add(mesh(new THREE.BoxGeometry(w, h, 0.014), frameM, x, y, 0.002)));
  // asılı makas, fırçalar, cetvel
  const sc = new THREE.Group();
  [-1, 1].forEach((s) => { const loop = mesh(new THREE.TorusGeometry(0.01, 0.0022, 10, 28), M.brass, s * 0.009, 0.03, 0.008); sc.add(loop); const bl = mesh(new THREE.BoxGeometry(0.004, 0.07, 0.0015), M.steel, s * 0.003, -0.015, 0.008); bl.rotation.z = s * 0.08; sc.add(bl); });
  sc.position.set(-0.11, 0.01, 0); peg.add(sc);
  [[-0.03, '#e48aa2'], [0.0, '#e7c27a'], [0.03, '#8fbcd6']].forEach(([x, col]) => {
    peg.add(mesh(cyl(0.0028, 0.0034, 0.1, 14), M.woodFine('#d8b089'), x, 0.0, 0.01));
    peg.add(mesh(cyl(0.003, 0.003, 0.012, 14), M.brass, x, -0.055, 0.01));
    const tip = mesh(new THREE.ConeGeometry(0.003, 0.012, 14), M.cloth(col), x, -0.067, 0.01); tip.rotation.z = Math.PI; peg.add(tip);
  });
  const coil = mesh(new THREE.TorusGeometry(0.022, 0.006, 12, 40), M.cloth('#e48aa2'), 0.1, 0.01, 0.01); peg.add(coil);
  peg.position.set(-0.46, 0.15, WALL_Z + 0.006);
  group.add(peg);

  const plaque = new THREE.Group();
  plaque.add(mesh(new RoundedBoxGeometry(0.27, 0.08, 0.01, 2, 0.003), M.woodFine('#4a2a20')));
  plaque.add(mesh(new THREE.PlaneGeometry(0.262, 0.0768), new THREE.MeshStandardMaterial({ map: T.plaqueTex(CONFIG.texts.workshopSign, CONFIG.texts.workshopSub), roughness: 0.55, metalness: 0.1 }), 0, 0, 0.0052));
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy]) => plaque.add(mesh(new THREE.SphereGeometry(0.0035, 12, 8), M.brass, sx * 0.124, sy * 0.032, 0.006)));
  plaque.position.set(0, 0.2, WALL_Z + 0.008);
  group.add(plaque);

  group.add(wallShelf(M, 0.44, 0.12, (shelf) => {
    const rnd = T.rng(5);
    [-0.11, -0.04, 0.03, 0.1].forEach((x, i) => {
      const jar = new THREE.Group();
      jar.add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 32), M.glass('#f4fbff')));
      jar.children[0].position.y = 0.03;
      const beadGeo = new THREE.SphereGeometry(0.0045, 10, 8);
      for (let k = 0; k < 40; k++) {
        const a = rnd() * 6.28, r = rnd() * 0.017;
        jar.add(mesh(beadGeo, M.plastic(C.beads[(rnd() * C.beads.length) | 0], 0.25), Math.cos(a) * r, 0.006 + rnd() * 0.035, Math.sin(a) * r));
      }
      jar.add(mesh(cyl(0.0235, 0.0235, 0.01, 32), M.brass, 0, 0.064, 0));
      jar.position.set(x, 0, 0);
      jar.rotation.y = i;
      shelf.add(jar);
    });
  }));

  return { group, turntable, toyMount: spin };
}

/* ------------------------------ ortak parçalar ------------------------------ */
function wallShelf(M, x, y, fill) {
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(0.32, 0.012, 0.075, 2, 0.003), M.woodFine('#8a5a3c'), 0, -0.006, 0));
  [-0.12, 0.12].forEach((bx) => {
    const br = mesh(new THREE.BoxGeometry(0.006, 0.04, 0.05), M.brassDark, bx, -0.03, -0.01);
    g.add(br);
  });
  const shelf = new THREE.Group();
  fill(shelf);
  shelf.position.y = 0;
  g.add(shelf);
  g.position.set(x, y, WALL_Z + 0.04);
  return g;
}

function brushCup(M, x, z) {
  const g = new THREE.Group();
  const prof = [[0, 0], [0.03, 0], [0.032, 0.004], [0.033, 0.075], [0.03, 0.075], [0.029, 0.006], [0, 0.006]].map(([a, b]) => new THREE.Vector2(a, b));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 48), M.ceramic(C.ceramic)));
  const glazeProf = [[0.0332, 0.05], [0.0335, 0.075], [0.03, 0.075]].map(([a, b]) => new THREE.Vector2(a, b));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(glazeProf, 48), M.ceramic(C.glaze)));
  [[-0.01, 0.12, '#e48aa2', 0.14], [0.008, -0.08, '#e7c27a', 0.16], [0.012, 0.18, '#8fbcd6', 0.12], [-0.006, -0.2, '#b49ad6', 0.13]].forEach(([ox, tilt, col, L], i) => {
    const b = new THREE.Group();
    b.add(mesh(cyl(0.0028, 0.0036, L, 14), M.woodFine('#d8b089'), 0, L / 2, 0));
    b.add(mesh(cyl(0.0032, 0.0032, 0.014, 14), M.brass, 0, L + 0.006, 0));
    b.add(mesh(new THREE.ConeGeometry(0.0034, 0.014, 14), M.cloth(col), 0, L + 0.02, 0));
    b.position.set(ox, 0.004, (i % 2 ? 1 : -1) * 0.008);
    b.rotation.set(tilt * 0.5, 0, tilt);
    g.add(b);
  });
  g.position.set(x, 0, z);
  return g;
}

function makeCandle(M) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.028, 0.06, 40, 1, true), M.glass(C.candleGlass));
  glass.position.y = 0.03;
  g.add(glass);
  g.add(mesh(cyl(0.028, 0.028, 0.003, 40), M.glass(C.candleGlass), 0, 0.0015, 0));
  g.add(mesh(cyl(0.0265, 0.0265, 0.045, 40), new THREE.MeshPhysicalMaterial({ color: C.wax, roughness: 0.5, transmission: 0.25, thickness: 0.02 }), 0, 0.024, 0));
  g.add(mesh(cyl(0.0008, 0.0008, 0.008, 6), M.dark, 0, 0.05, 0));
  const flameMat = new THREE.SpriteMaterial({ map: T.flameTex(), blending: THREE.AdditiveBlending, depthWrite: false, color: '#ffffff' });
  const flame = new THREE.Sprite(flameMat);
  flame.scale.set(0.011, 0.024, 1);
  flame.position.set(0, 0.063, 0);
  g.add(flame);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glowTex('rgba(255,210,140,.5)', 'rgba(255,170,90,0)'), blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(0.09, 0.09, 1);
  glow.position.set(0, 0.06, 0);
  g.add(glow);
  const light = new THREE.PointLight('#ffb36b', 0.06, 0.8, 2);
  light.position.set(0, 0.07, 0);
  g.add(light);
  return {
    group: g,
    update(t) {
      const f = 1 + Math.sin(t * 13) * 0.05 + Math.sin(t * 7.3) * 0.06;
      flame.scale.set(0.011 * (2 - f), 0.024 * f, 1);
      light.intensity = 0.05 + 0.015 * f;
    }
  };
}
