/* Oyuncak pony — temel gövde hazır 3B modelden (assets/models/pony*.glb, saçsız "base" model).
   Model tek parça ve sabit pozlu: yürürken bacak yerine tüm gövde tıpış tıpış sallanır.
   Gövde rengi, yüzeyi (saten / sedef / simli) ve kanat/boynuz seçimi config'teki bodies'den gelir.
   Saç, göz baskısı ve çıkartma yerleri modelin yüzeyine ışın atılarak otomatik bulunur.
   Pony +x yönüne bakar, ayakların ortası (0,0,0). Birim: metre. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG } from './config.js';
import { canvasTex } from './assets.js';
import { makeEyeGuides } from './parts.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
const UP = V(0, 1, 0);

let MODELS = null;

/* modelleri bir kez yükle ve bağlantı noktalarını hesapla */
export async function loadPonyModels() {
  // modeller base64 JSON içinde (her ortamda sunulabilen dosya türü)
  const loader = new GLTFLoader();
  const load = async (name) => {
    const j = await (await fetch('assets/models/' + name + '.json')).json();
    const bin = Uint8Array.from(atob(j.glb), (c) => c.charCodeAt(0));
    return loader.parseAsync(bin.buffer, '');
  };
  const [plain, horn] = await Promise.all([load('pony'), load('pony_horn')]);
  MODELS = { earth: prepare(plain), horn: prepare(horn) };
}

function firstGeo(gltf) {
  let g = null;
  gltf.scene.traverse((o) => { if (!g && o.isMesh) g = o.geometry; });
  return g;
}

function prepare(gltf) {
  const geo = firstGeo(gltf);
  // simli yüzey için basit kutu izdüşümlü UV
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) + p.getZ(i)) * 22; uv[i * 2 + 1] = p.getY(i) * 22; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const probe = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  // dışarıdan içeri doğru ışın: yüzeydeki noktayı ve normalini bul
  const hit = (center, dir) => {
    const d = dir.clone().normalize();
    ray.set(center.clone().addScaledVector(d, 0.25), d.clone().negate());
    const h = ray.intersectObject(probe, false)[0];
    if (!h) return { p: center.clone(), n: d };
    const n = h.face.normal.clone();
    if (n.dot(d) < 0) n.negate();
    return { p: h.point.clone(), n };
  };
  const bb = geo.boundingBox;
  const height = bb.max.y;
  // kafa merkezi: modelin üst-ön bölgesindeki noktaların ortalaması
  const hc = V(0, 0, 0);
  let k = 0;
  for (let i = 0; i < p.count; i += 3) {
    if (p.getY(i) > height * 0.66 && p.getX(i) > 0.035 && p.getY(i) < height * 0.93) { hc.x += p.getX(i); hc.y += p.getY(i); hc.z += p.getZ(i); k++; }
  }
  hc.multiplyScalar(1 / Math.max(1, k));
  hc.z = 0;
  const head = hit(hc, V(0, 1, 0)).p.y - hc.y; // kafa yarıçapı (yaklaşık)

  // gözler: yüzün ön-yan tarafı
  // göz çukurları: modeldeki oyuk yuvaları bul, gözü tam içine oturtacak yüzeyi çıkar
  const sockets = [-1, 1].map((sd) => buildSocket(geo, null, sd));
  const eyeAnchors = sockets.map((k) => ({ p: k.center.clone().addScaledVector(k.n, k.depth), n: k.n.clone(), a: k.a, b: k.b }));
  // yele sırtı: boyun dibinden alına
  const neckBase = V(hc.x - 0.045, height * 0.52, 0);
  const crest = [];
  [0, 0.35, 0.7].forEach((t) => {
    const c = neckBase.clone().lerp(V(hc.x - head * 0.4, hc.y - head * 0.2, 0), t);
    crest.push(hit(c, V(-0.75, 0.66, 0)).p);
  });
  [150, 122, 98].forEach((deg) => {
    const a = (deg * Math.PI) / 180;
    crest.push(hit(hc, V(Math.cos(a), Math.sin(a), 0)).p);
  });
  // kuyruk yuvası: sağrının arkası
  const rump = hit(V(bb.min.x + 0.03, height * 0.52, 0), V(-1, 0.35, 0));
  // kalça (çıkartma yeri)
  const hip = [-1, 1].map((sd) => hit(V(bb.min.x + 0.03, height * 0.47, 0), V(0, 0.25, sd)));
  // omuz (kanatlar için)
  const shoulder = [-1, 1].map((sd) => hit(V(0.012, height * 0.5, 0), V(0, 0.3, sd)));
  return { geo, height, hc, head, eyeAnchors, sockets, crest, rump, hip, shoulder, xmin: bb.min.x };
}

/* Göz çukuru: çukurun tabanındaki yüzleri kopyalayıp düzlemsel UV ver (göz dokusu tam oturur).
   Ayrıca üstüne hafif kubbeli şeffaf mercek (parlaklık) için ikinci geometri. */
function fitHeadSphere(pos) {
  // en küçük kareler küre: |p|^2 = 2c·p + k
  const M = Array.from({ length: 4 }, () => [0, 0, 0, 0]), r = [0, 0, 0, 0];
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 2) {
    p.fromBufferAttribute(pos, i);
    if (p.y < 0.105 || p.x < 0.02 || p.y > 0.172) continue;
    const row = [2 * p.x, 2 * p.y, 2 * p.z, 1], b = p.lengthSq();
    for (let a = 0; a < 4; a++) { r[a] += row[a] * b; for (let c = 0; c < 4; c++) M[a][c] += row[a] * row[c]; }
  }
  for (let i = 0; i < 4; i++) { // Gauss eleme
    let mx = i; for (let k = i + 1; k < 4; k++) if (Math.abs(M[k][i]) > Math.abs(M[mx][i])) mx = k;
    [M[i], M[mx]] = [M[mx], M[i]]; [r[i], r[mx]] = [r[mx], r[i]];
    for (let k = i + 1; k < 4; k++) { const f = M[k][i] / M[i][i]; for (let c = i; c < 4; c++) M[k][c] -= f * M[i][c]; r[k] -= f * r[i]; }
  }
  const x = [0, 0, 0, 0];
  for (let i = 3; i >= 0; i--) { let s2 = r[i]; for (let c = i + 1; c < 4; c++) s2 -= M[i][c] * x[c]; x[i] = s2 / M[i][i]; }
  const C = V(x[0], x[1], x[2]);
  return { C, R: Math.sqrt(x[3] + C.lengthSq()) };
}

let HEAD_SPHERE = null;
function buildSocket(geo, h0, sd) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index.array;
  const S = fitHeadSphere(pos);
  const A = new THREE.Vector3(), Bv = new THREE.Vector3(), Cv = new THREE.Vector3(), c = new THREE.Vector3();
  // çukur = kafa küresinin belirgin şekilde içinde kalan, yüzün ön-yanındaki yüzler
  let faces = [];
  for (let f = 0; f < idx.length; f += 3) {
    A.fromBufferAttribute(pos, idx[f]); Bv.fromBufferAttribute(pos, idx[f + 1]); Cv.fromBufferAttribute(pos, idx[f + 2]);
    c.copy(A).add(Bv).add(Cv).multiplyScalar(1 / 3);
    if (c.x < S.C.x + 0.004 || c.y < S.C.y - 0.03 || c.y > S.C.y + 0.03 || sd * c.z < 0.004) continue;
    const def = S.R - c.distanceTo(S.C);
    if (def < 0.0022) continue;
    const fn = new THREE.Vector3().subVectors(Cv, Bv).cross(new THREE.Vector3().subVectors(A, Bv)).normalize();
    faces.push({ f, c: c.clone(), def, fn });
  }
  // en büyük kümeyi al (ağırlık merkezi etrafında)
  for (let it = 0; it < 3; it++) {
    const m = new THREE.Vector3(); faces.forEach((F) => m.add(F.c)); m.multiplyScalar(1 / Math.max(1, faces.length));
    faces = faces.filter((F) => F.c.distanceTo(m) < 0.02);
  }
  const p0 = new THREE.Vector3(); faces.forEach((F) => p0.add(F.c)); p0.multiplyScalar(1 / Math.max(1, faces.length));
  const n = p0.clone().sub(S.C).normalize(); // çukurun bakış yönü
  let u = V(0, 1, 0).cross(n).normalize();
  if (u.x < 0) u.negate();
  let v = n.clone().cross(u).normalize();
  if (v.y < 0) v.negate();
  const local = (q) => { const d = q.clone().sub(p0); return { uu: d.dot(u), vv: d.dot(v), hh: d.dot(n) }; };
  faces.forEach((F) => Object.assign(F, local(F.c)));
  const sel = faces;
  const floor = Math.min(...sel.map((F) => F.hh));
  const depth = Math.max(0.001, Math.max(...sel.map((F) => F.def)));
  // çukurun gerçek elips biçimi (ağırlık merkezi + ana eksenler): göz tam ve orantılı otursun
  let mu = 0, mv = 0, wsum = 0;
  sel.forEach((F) => { mu += F.uu; mv += F.vv; wsum++; });
  mu /= wsum || 1; mv /= wsum || 1;
  let suu = 0, svv = 0, suv = 0;
  sel.forEach((F) => { const x = F.uu - mu, y = F.vv - mv; suu += x * x; svv += y * y; suv += x * y; });
  suu /= wsum || 1; svv /= wsum || 1; suv /= wsum || 1;
  const tr = suu + svv, det = suu * svv - suv * suv, disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
  const l1 = tr / 2 + disc, l2 = tr / 2 - disc; // l1 büyük
  let ang = 0.5 * Math.atan2(2 * suv, suu - svv); // büyük eksenin açısı (u'ya göre)
  // büyük eksen dikey olsun: dokudaki göz dik elips
  let big = 2 * Math.sqrt(l1), small = 2 * Math.sqrt(Math.max(l2, 1e-10));
  let axV = V(Math.cos(ang), Math.sin(ang), 0); // (u,v) düzleminde büyük eksen
  if (Math.abs(axV.y) < Math.abs(axV.x)) { axV = V(-Math.sin(ang), Math.cos(ang), 0); [big, small] = [small, big]; }
  if (axV.y < 0) axV.negate();
  const axU = V(axV.y, -axV.x, 0); // büyük eksene dik, öne bakan
  const a = small * 1.06, b = big * 1.06;
  const proj = (L) => { const x = L.uu - mu, y = L.vv - mv; return { pu: x * axU.x + y * axU.y, pv: x * axV.x + y * axV.y }; };
  const center = p0.clone().addScaledVector(u, mu).addScaledVector(v, mv);
  const P = [], N = [], UV = [], PL = [];
  const tmp = new THREE.Vector3(), tn = new THREE.Vector3();
  sel.forEach((F) => {
    for (let k = 0; k < 3; k++) {
      const vi = idx[F.f + k];
      tmp.fromBufferAttribute(pos, vi); tn.fromBufferAttribute(nor, vi);
      const L = local(tmp);
      const J = proj(L);
      const e = Math.min(1, (J.pu / a) ** 2 + (J.pv / b) ** 2);
      const q = tmp.clone().addScaledVector(n, 0.00025);
      P.push(q.x, q.y, q.z); N.push(tn.x, tn.y, tn.z);
      UV.push((250 + (J.pu / a) * 142) / 512, 1 - (285 - (J.pv / b) * 182) / 512);
      const l = tmp.clone().addScaledVector(n, 0.0007 + depth * 0.55 * (1 - e));
      PL.push(l.x, l.y, l.z);
    }
  });
  const mk = (arr) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    return g;
  };
  const eyeGeo = mk(P), lensGeo = mk(PL);
  lensGeo.computeVertexNormals();
  return { eyeGeo, lensGeo, center, n, u, v, a, b, depth };
}

// sim (glitter) dokusu
const glitterCache = new Map();
function glitterTex(base) {
  if (glitterCache.has(base)) return glitterCache.get(base);
  const c = new THREE.Color(base);
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) {
      const r = Math.random();
      g.fillStyle = r < 0.4 ? '#ffffff' : r < 0.7 ? '#' + c.clone().lerp(new THREE.Color('#ffffff'), 0.6).getHexString() : r < 0.85 ? '#ffd6f2' : '#' + c.clone().lerp(new THREE.Color('#3a0a2a'), 0.3).getHexString();
      g.globalAlpha = 0.5 + Math.random() * 0.5;
      const s = 1 + Math.random() * 2.2;
      g.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
    g.globalAlpha = 1;
  }, { repeat: true });
  glitterCache.set(base, t);
  return t;
}

function mirrorZ(geo) {
  const g = geo.clone();
  g.scale(1, 1, -1);
  if (g.index) {
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    g.index.needsUpdate = true;
  } else {
    // indekssiz geometri: her üçgenin 2. ve 3. köşesini yer değiştir
    for (const name in g.attributes) {
      const at = g.attributes[name], k = at.itemSize, arr = at.array;
      for (let v = 0; v < at.count; v += 3) for (let c = 0; c < k; c++) { const t = arr[(v + 1) * k + c]; arr[(v + 1) * k + c] = arr[(v + 2) * k + c]; arr[(v + 2) * k + c] = t; }
      at.needsUpdate = true;
    }
  }
  g.computeVertexNormals();
  return g;
}

export function buildToy(bodyIndex) {
  if (!MODELS) throw new Error('loadPonyModels() önce çağrılmalı');
  const B = CONFIG.bodies[bodyIndex];
  const M = B.kind === 'unicorn' ? MODELS.horn : MODELS.earth;
  const head = M.head;

  /* ------------------------------ malzemeler ------------------------------ */
  const fin = B.finish || 'satin';
  const coatOpts = { color: B.coat, roughness: 0.44, clearcoat: 0.28, clearcoatRoughness: 0.32, sheenRoughness: 0.55 };
  if (fin === 'pearl') Object.assign(coatOpts, { iridescence: 0.9, iridescenceIOR: 1.35, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 520, roughness: 0.36, clearcoat: 0.45 });
  if (fin === 'glitter') Object.assign(coatOpts, { color: '#ffffff', map: glitterTex(B.coat), roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.35, emissive: '#ffffff', emissiveMap: glitterTex(B.coat), emissiveIntensity: 0.06 });
  const coat = new THREE.MeshPhysicalMaterial(coatOpts);
  const mats = {
    coat, coatPlain: coat, muzzle: coat,
    seam: new THREE.MeshStandardMaterial({ color: new THREE.Color(B.coat).lerp(new THREE.Color('#3a2030'), 0.3), roughness: 0.6 }),
    socket: new THREE.MeshStandardMaterial({ color: '#3e2c38', roughness: 0.55 })
  };

  const root = new THREE.Group();
  root.name = 'toy';
  const bodyMesh = mesh(M.geo, coat);
  bodyMesh.castShadow = true; bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  // kanatlar (katlı, tüy kıvrımlı) — omuzlara
  if (B.kind === 'pegasus') {
    const sh = new THREE.Shape(), k = 0.045;
    sh.moveTo(0, 0);
    sh.bezierCurveTo(-0.15 * k, 0.55 * k, -0.6 * k, 0.95 * k, -1.05 * k, 0.98 * k);
    sh.quadraticCurveTo(-0.95 * k, 0.72 * k, -1.12 * k, 0.6 * k);
    sh.quadraticCurveTo(-0.9 * k, 0.48 * k, -1.02 * k, 0.3 * k);
    sh.quadraticCurveTo(-0.76 * k, 0.24 * k, -0.84 * k, 0.06 * k);
    sh.quadraticCurveTo(-0.5 * k, 0.02 * k, -0.52 * k, -0.12 * k);
    sh.quadraticCurveTo(-0.2 * k, -0.12 * k, 0, 0);
    const wingGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.0024, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 3, curveSegments: 16 });
    M.shoulder.forEach((s, i) => {
      const sd = i === 0 ? -1 : 1;
      const w = mesh(sd > 0 ? wingGeo : mirrorZ(wingGeo), coat, s.p.x + 0.004, s.p.y, s.p.z + sd * 0.001);
      w.rotation.set(sd * 0.18, 0, 0.18);
      w.castShadow = true;
      root.add(w);
    });
  }

  // sabit "kafa" grubu: göz baskıları buraya eklenir (model tek parça)
  const headGroup = new THREE.Group();
  root.add(headGroup);
  const eyes = M.eyeAnchors.map((a) => { const g = new THREE.Group(); g.position.copy(a.p); headGroup.add(g); return g; });

  // saç ekim delikleri (boş oyuncakta görünür)
  const maneSockets = [];
  const cc = new THREE.CatmullRomCurve3(M.crest);
  const holeGeo = new THREE.CylinderGeometry(head * 0.03, head * 0.03, head * 0.02, 12);
  for (let i = 0; i < 9; i++) {
    const u = 0.04 + (i / 8) * 0.92, p = cc.getPointAt(u), t = cc.getTangentAt(u);
    const h = mesh(holeGeo, mats.socket);
    h.position.copy(p);
    h.quaternion.setFromUnitVectors(UP, V(-t.y, t.x, 0).normalize());
    headGroup.add(h);
    maneSockets.push(h);
  }

  // kuyruk yuvası
  const tailSocket = new THREE.Group();
  tailSocket.position.copy(M.rump.p);
  const th = mesh(new THREE.CylinderGeometry(head * 0.09, head * 0.09, head * 0.02, 24), mats.socket);
  th.rotation.z = Math.PI / 2;
  tailSocket.add(th);
  tailSocket.rotation.z = -0.35;
  root.add(tailSocket);

  const slots = { tail: new THREE.Group(), mane: new THREE.Group(), decals: new THREE.Group() };
  tailSocket.add(slots.tail);
  slots.tail.rotation.z = 0.35;
  headGroup.add(slots.mane);
  root.add(slots.decals);

  // bacak animasyonu yok (tek parça model) — yaşam kodu için boş pivotlar
  const legs = [0, 1, 2, 3].map(() => new THREE.Group());

  const parts = {};
  function setPart(kind, obj) {
    if (parts[kind]) parts[kind].removeFromParent();
    parts[kind] = obj;
  }

  // tüy rengini değiştir (gövde, kanat, boynuz; boş göz çukurları)
  function setCoat(color) {
    toy.coatColor = color;
    if (fin === 'glitter') { coat.map = glitterTex(color); coat.emissiveMap = coat.map; coat.color.set('#ffffff'); }
    else coat.color.set(color);
    coat.needsUpdate = true;
    if (toy.parts.eyeGuide) makeEyeGuides(toy);
    (toy.parts.eye || []).forEach((m) => { m.userData.closed = null; });
  }

  const top = M.height;
  const toy = {
    root, mats, legs, head: headGroup, headMesh: bodyMesh, eyes, maneSockets, tailSocket, body: B, bodyMesh,
    rigid: true,
    geom: { head, hc: M.hc, hx: M.hc.x, hy: M.hc.y, crest: M.crest, eyeAnchors: M.eyeAnchors, sockets: M.sockets, tailDrop: M.rump.p.y - 0.01, hairK: 1 },
    slots, hip: M.hip, parts, setPart, setCoat, coatColor: B.coat,
    height: top,
    anchor: () => root.localToWorld(V(M.hc.x * 0.4, top + 0.02, 0)),
    center: () => root.localToWorld(V(0, top * 0.5, 0))
  };
  makeEyeGuides(toy);
  return toy;
}
