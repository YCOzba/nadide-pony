/* Adım adım süsleme: maket çerçevesi (sprue) + boya kavanozları + 3D sürükle-bırak.
   Kuyruk → Yele → Göz rengi → Çıkartma. Parça çerçeveden "çıt" diye kopar, yuvaya "klik" diye oturur. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from './config.js';
import * as T from './assets.js';
import { buildTail, buildMane, recolor, stickerTex, makeDecals, makeEyeDecals, eyePlane, recolorEyePlanes, asSet } from './parts.js';
import { sparkleBurst, makeTargetRing } from './fx.js';
import { tween, ease } from './tween.js';

const STEPS = CONFIG.steps;
const palFor = (key) => (key === 'coat' ? CONFIG.coatPalette : CONFIG.palette);
const SPIN_FOR = { coat: -0.6, tail: 0.75, mane: -0.2, eye: -0.95, sticker: 0.3 };
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };

export function createBuilder({ engine, world, audio, reduced, onDone }) {
  const { scene, camera } = engine;
  const $ = (s) => document.querySelector(s);
  const ui = {
    root: $('#builder'), label: $('#nameTag .label'), title: $('#nameTag .name'), hint: $('#stepHint'),
    dots: $('#stepDots'), prev: $('#prevBtn'), next: $('#nextBtn'), tip: $('#partTip')
  };

  /* ------------------------------ masa düzeni ------------------------------ */
  const STAND_POS = new THREE.Vector3(-0.245, 0.003, 0.0);
  const stand = buildStand();
  stand.root.position.copy(STAND_POS);
  stand.root.rotation.y = 0.28;
  world.root.add(stand.root);

  const pots = buildPots();
  world.root.add(pots.root);

  const ring = makeTargetRing();
  scene.add(ring.sprite);

  let toy = null, step = 0, open = false, busy = false;
  let items = [];
  const choice = {}; // key → { style, color }
  const colorIdx = { ...CONFIG.defaultColor };
  let hoverItem = null, hoverPot = -1;

  stand.root.visible = pots.root.visible = false;

  /* ------------------------------ yardımcılar ------------------------------ */
  const spin = world.toyMount;
  function spinTo(key) {
    const cur = spin.rotation.y, base = SPIN_FOR[key];
    const want = base + Math.PI * 2 * Math.round((cur - base) / (Math.PI * 2));
    return tween(reduced ? 1 : 900, (e) => (spin.rotation.y = cur + (want - cur) * e), ease.inOut);
  }

  const nearEyeIndex = () => {
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    toy.eyes[0].getWorldPosition(a); toy.eyes[1].getWorldPosition(b);
    return a.distanceTo(camera.position) < b.distanceTo(camera.position) ? 0 : 1;
  };
  const nearHip = () => {
    const pts = toy.hip.map((h) => toy.root.localToWorld(h.p.clone()));
    return pts[0].distanceTo(camera.position) < pts[1].distanceTo(camera.position) ? 0 : 1;
  };

  function anchorWorld(key) {
    const v = new THREE.Vector3();
    if (key === 'tail') toy.slots.tail.getWorldPosition(v);
    else if (key === 'mane') { const c = new THREE.CatmullRomCurve3(toy.geom.crest).getPointAt(0.62); toy.head.localToWorld(v.copy(c)); }
    else if (key === 'eye') toy.eyes[nearEyeIndex()].getWorldPosition(v);
    else toy.root.localToWorld(v.copy(toy.hip[nearHip()].p));
    return v;
  }

  /* ------------------------------ parça üretimi ------------------------------ */
  function makePart(key, style, color, forSprue) {
    if (key === 'tail') return buildTail(style, color, toy.geom);
    if (key === 'mane') return buildMane(style, color, toy.geom);
    if (key === 'eye') {
      const g = new THREE.Group();
      if (forSprue) [-1, 1].forEach((sd) => { const m = eyePlane(style, color, 0.03, sd < 0); m.position.x = sd * 0.015; g.add(m); });
      else g.add(eyePlane(style, color, toy.geom.head * 0.9, false));
      return g;
    }
    const sz = forSprue ? 0.031 : toy.geom.head * 0.75;
    const m = mesh(new THREE.PlaneGeometry(sz, sz), new THREE.MeshStandardMaterial({ map: stickerTex(style), transparent: true, roughness: 0.5, side: THREE.DoubleSide, alphaTest: 0.02 }));
    m.userData.sticker = true;
    const g = new THREE.Group(); g.add(m);
    return g;
  }

  function paintItem(it, color) {
    const key = STEPS[step].key;
    if (key === 'eye') recolorEyePlanes(it.obj, color);
    else if (key === 'sticker') return;
    else recolor(it.obj, color);
  }

  /* ------------------------------ çerçeveyi doldur ------------------------------ */
  function fillSprue() {
    items.forEach((it) => it.holder.removeFromParent());
    items = [];
    const key = STEPS[step].key;
    const opts = CONFIG.options[key] || [];
    const color = palFor(key)[colorIdx[key]].c;
    const isSheet = key === 'sticker';
    stand.frame.visible = !isSheet && key !== 'coat';
    stand.sheet.visible = isSheet;
    const cells = isSheet ? stand.sheetCells : stand.cells;
    opts.forEach((opt, i) => {
      const obj = makePart(key, opt.id, color, true);
      const holder = new THREE.Group();
      const pivot = new THREE.Group();
      holder.add(pivot);
      pivot.add(obj);
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
      const fit = isSheet ? 1 : (key === 'eye' ? 0.8 : 0.042 / Math.max(size.x, size.y));
      obj.position.copy(ctr).multiplyScalar(-1);
      pivot.scale.setScalar(fit);
      if (key === 'tail' || key === 'mane') pivot.rotation.y = 0.35;
      const c = cells[i];
      holder.position.set(c.x, c.y, isSheet ? 0.0012 : 0.006);
      // ince parçalar kolay tutulsun diye hücre büyüklüğünde görünmez tutma alanı
      const hit = mesh(new THREE.PlaneGeometry(isSheet ? 0.034 : 0.068, isSheet ? 0.038 : 0.05), new THREE.MeshBasicMaterial({ visible: false }), 0, 0, 0.004);
      holder.add(hit);
      (isSheet ? stand.sheet : stand.frame).add(holder);
      const it = { holder, pivot, obj, opt, i, fit, key };
      holder.traverse((m) => { if (m.isMesh) { m.userData.item = it; m.castShadow = true; } });
      items.push(it);
    });
  }

  /* ------------------------------ adım arayüzü ------------------------------ */
  function renderStep() {
    const st = STEPS[step];
    ui.label.textContent = `${toy.body.name} · ${CONFIG.texts.stepLabel} ${step + 1}/${STEPS.length}`;
    ui.title.textContent = st.title;
    ui.hint.textContent = st.hint;
    ui.dots.innerHTML = STEPS.map((s, i) => `<i class="${i < step ? 'done' : i === step ? 'on' : ''}"></i>`).join('');
    ui.prev.style.visibility = step === 0 ? 'hidden' : 'visible';
    const last = step === STEPS.length - 1;
    ui.next.textContent = last ? CONFIG.texts.done : CONFIG.texts.next;
    ui.next.classList.toggle('done-btn', last);
    ui.next.disabled = st.key !== 'coat' && !choice[st.key];
    pots.setPalette(palFor(st.key), st.key === 'sticker');
    pots.select(colorIdx[st.key]);
    fillSprue();
    spinTo(st.key);
  }

  function goStep(n) {
    if (busy) return;
    step = Math.max(0, Math.min(STEPS.length - 1, n));
    audio.play('page');
    renderStep();
  }

  /* ------------------------------ renk seçimi ------------------------------ */
  function selectColor(idx) {
    const key = STEPS[step].key;
    colorIdx[key] = idx;
    pots.select(idx);
    audio.play('brush');
    const col = palFor(key)[idx].c;
    if (key === 'coat') {
      toy.setCoat(col[0]);
      choice.coat = { color: col[0] };
      bounceToy();
      const c = new THREE.Vector3();
      toy.root.localToWorld(c.set(0, toy.height * 0.5, 0));
      sparkleBurst(scene, c, { count: 14, spread: 0.07, size: 0.014 });
      return;
    }
    items.forEach((it) => {
      paintItem(it, col);
      tween(260, (e, t) => it.pivot.scale.setScalar(it.fit * (1 + Math.sin(t * Math.PI) * 0.08)), ease.out);
    });
    // takılmış parçayı da canlı boya
    if (choice[key]) {
      choice[key].color = col;
      if (key === 'eye') makeEyeDecals(toy, choice[key].style, col);
      else if (key === 'sticker') applyDecal(choice[key].style, col, false);
      else if (toy.parts[key]) recolor(toy.parts[key], col);
    }
  }

  /* ------------------------------ sürükle-bırak ------------------------------ */
  const ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), plane = new THREE.Plane(), hitP = new THREE.Vector3();
  let press = null, drag = null, orbit = null;

  function pointerRay(x, y) {
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }
  function pickAt(x, y) {
    pointerRay(x, y);
    const objs = items.map((i) => i.holder).concat(pots.list.map((p) => p.group));
    const h = ray.intersectObjects(objs, true)[0];
    if (!h) return null;
    let o = h.object;
    while (o && !o.userData.item && o.userData.pot === undefined) o = o.parent;
    return o ? (o.userData.item ? { item: o.userData.item } : { pot: o.userData.pot }) : null;
  }
  function onToy(x, y) {
    pointerRay(x, y);
    return ray.intersectObject(toy.root, true).length > 0;
  }

  function slotParent(key) {
    if (key === 'tail') return toy.slots.tail;
    if (key === 'mane') return toy.slots.mane;
    return null;
  }

  function beginDrag(it, x, y) {
    const key = it.key, color = palFor(key)[colorIdx[key]].c;
    audio.play('snap');
    it.holder.visible = false;
    const part = makePart(key, it.opt.id, color, false);
    const root = new THREE.Group();
    const inner = new THREE.Group();
    root.add(inner);
    inner.add(part);
    // parçayı ortasından tut
    const box = new THREE.Box3().setFromObject(part);
    const ctr = box.getCenter(new THREE.Vector3());
    part.position.copy(ctr).multiplyScalar(-1);
    const parent = slotParent(key);
    if (parent) parent.getWorldQuaternion(root.quaternion);
    else root.quaternion.copy(camera.quaternion);
    it.holder.getWorldPosition(root.position);
    scene.add(root);
    const startScale = key === 'sticker' || key === 'eye' ? 1.1 : Math.max(0.6, Math.min(1.6, it.fit * 0.9));
    root.scale.setScalar(startScale);
    tween(220, (e) => root.scale.setScalar(startScale + (1 - startScale) * e), ease.out);
    const anchor = anchorWorld(key);
    plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), anchor);
    drag = { it, key, part, root, inner, anchor, x, y, target: root.position.clone(), near: false };
    ui.tip.classList.add('hidden');
    document.body.style.cursor = 'grabbing';
  }

  function dragMove(x, y) {
    drag.x = x; drag.y = y;
    pointerRay(x, y);
    if (ray.ray.intersectPlane(plane, hitP)) drag.target.copy(hitP);
  }

  function isNear() {
    const a = engine.toScreen(drag.anchor);
    const p = new THREE.Vector3();
    drag.part.getWorldPosition(p);
    const o = engine.toScreen(p);
    const d1 = Math.hypot(a.x - drag.x, a.y - drag.y), d2 = Math.hypot(a.x - o.x, a.y - o.y);
    const lim = Math.max(70, Math.min(window.innerWidth, window.innerHeight) * 0.11);
    return Math.min(d1, d2) < lim;
  }

  async function drop() {
    const d = drag; drag = null;
    document.body.style.cursor = '';
    if (d.near) await snapIn(d);
    else await sendBack(d);
  }

  async function sendBack(d) {
    busy = true;
    audio.play('pop');
    const from = d.root.position.clone(), to = new THREE.Vector3();
    d.it.holder.getWorldPosition(to);
    const s0 = d.root.scale.x, s1 = d.key === 'sticker' || d.key === 'eye' ? 1 : d.it.fit;
    await tween(reduced ? 1 : 380, (e) => { d.root.position.lerpVectors(from, to, e); d.root.scale.setScalar(s0 + (s1 - s0) * e); }, ease.inOut);
    d.root.removeFromParent();
    d.it.holder.visible = true;
    busy = false;
  }

  async function snapIn(d) {
    busy = true;
    const key = d.key, color = palFor(key)[colorIdx[key]].c;
    if (key === 'sticker' || key === 'eye') {
      // baskı yüzeye uçar, sonra "yapışır"
      const hp = anchorWorld(key);
      const from = d.root.position.clone();
      await tween(reduced ? 1 : 280, (e) => { d.root.position.lerpVectors(from, hp, e); d.root.scale.setScalar(1 - e * 0.4); }, ease.in);
      d.root.removeFromParent();
      if (key === 'eye') {
        const ms = makeEyeDecals(toy, d.it.opt.id, color, 0);
        tween(350, (e) => ms.forEach((m) => (m.material.opacity = e)), ease.out);
      } else applyDecal(d.it.opt.id, color, true);
      audio.play('sticker');
    } else {
      const parent = slotParent(key);
      parent.attach(d.part);
      d.root.removeFromParent();
      const p0 = d.part.position.clone(), q0 = d.part.quaternion.clone(), s0 = d.part.scale.x;
      const qI = new THREE.Quaternion();
      await tween(reduced ? 1 : 420, (e) => {
        d.part.position.lerpVectors(p0, new THREE.Vector3(), Math.min(1, e));
        d.part.quaternion.slerpQuaternions(q0, qI, Math.min(1, e));
        d.part.scale.setScalar(s0 + (1 - s0) * e);
      }, ease.outBack);
      d.part.position.set(0, 0, 0); d.part.quaternion.identity(); d.part.scale.setScalar(1);
      toy.setPart(key, d.part);
      audio.play('click');
    }
    choice[key] = { style: d.it.opt.id, color };
    d.it.holder.visible = true;
    sparkleBurst(scene, d.anchor, { count: 16, spread: 0.05, size: 0.016 });
    bounceToy();
    ui.next.disabled = false;
    ui.next.classList.add('ready');
    setTimeout(() => ui.next.classList.remove('ready'), 900);
    busy = false;
  }

  function applyDecal(id, color, animate) {
    const meshes = makeDecals(toy, id, color, animate ? 0 : 1);
    if (animate) tween(350, (e) => meshes.forEach((m) => (m.material.opacity = e)), ease.out);
  }

  function bounceToy() {
    const r = toy.root;
    tween(reduced ? 1 : 420, (e, t) => {
      const k = Math.sin(t * Math.PI * 2) * (1 - t) * 0.06;
      r.scale.set(1 - k * 0.5, 1 + k, 1 - k * 0.5);
    }, ease.linear).then(() => r.scale.set(1, 1, 1));
  }

  async function tapApply(it) {
    beginDrag(it, 0, 0);
    const d = drag;
    const from = d.root.position.clone();
    busy = true;
    await tween(reduced ? 1 : 460, (e) => d.root.position.lerpVectors(from, d.anchor, e), ease.inOut);
    busy = false;
    drag = null;
    document.body.style.cursor = '';
    await snapIn(d);
  }

  /* ------------------------------ olaylar ------------------------------ */
  const canvas = $('#gl');
  canvas.addEventListener('pointerdown', (e) => {
    if (!open || busy || drag) return;
    const hit = pickAt(e.clientX, e.clientY);
    if (hit && hit.pot !== undefined) { selectColor(hit.pot); return; }
    if (hit && hit.item) { press = { it: hit.item, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); return; }
    orbit = { x: e.clientX, rot: spin.rotation.y };
    canvas.setPointerCapture(e.pointerId);
    document.body.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!open) return;
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) { beginDrag(press.it, e.clientX, e.clientY); press = null; }
    if (drag) { dragMove(e.clientX, e.clientY); return; }
    if (orbit) { spin.rotation.y = orbit.rot + (e.clientX - orbit.x) * 0.012; return; }
    if (busy) return;
    const hit = pickAt(e.clientX, e.clientY);
    hoverItem = hit && hit.item ? hit.item : null;
    hoverPot = hit && hit.pot !== undefined ? hit.pot : -1;
    if (hoverItem || hoverPot >= 0) {
      ui.tip.textContent = hoverItem ? hoverItem.opt.name : palFor(STEPS[step].key)[hoverPot].n;
      ui.tip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 18}px)`;
      ui.tip.classList.remove('hidden');
      document.body.style.cursor = hoverItem ? 'grab' : 'pointer';
    } else {
      ui.tip.classList.add('hidden');
      document.body.style.cursor = onToy(e.clientX, e.clientY) ? 'ew-resize' : '';
    }
  });
  const up = (e) => {
    if (!open) return;
    if (press) { const it = press.it; press = null; tapApply(it); }
    else if (drag) drop();
    if (orbit) { orbit = null; document.body.style.cursor = ''; }
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  ui.prev.addEventListener('click', () => goStep(step - 1));
  ui.next.addEventListener('click', () => {
    if (busy || ui.next.disabled) return;
    if (step < STEPS.length - 1) goStep(step + 1);
    else finish();
  });

  // tezgâh (çerçeve standı + boya kavanozları) sadece süslerken masada
  let deskShown = false;
  function showDesk(v) {
    if (v === deskShown) return;
    deskShown = v;
    const objs = [stand.root, pots.root];
    if (v) objs.forEach((o) => { o.visible = true; o.scale.setScalar(0.001); });
    tween(reduced ? 1 : v ? 520 : 360, (e) => objs.forEach((o) => o.scale.setScalar(Math.max(0.001, v ? e : 1 - e))), v ? ease.outBack : ease.in)
      .then(() => { if (!deskShown) objs.forEach((o) => (o.visible = false)); });
  }

  async function finish() {
    open = false;
    ring.set(false, false);
    ui.tip.classList.add('hidden');
    audio.play('chime');
    const c = new THREE.Vector3();
    toy.root.localToWorld(c.set(0, toy.height * 0.55, 0));
    sparkleBurst(scene, c, { count: 34, spread: 0.12, size: 0.022, ms: 1100 });
    onDone && onDone({ body: CONFIG.bodies.indexOf(toy.body), ...JSON.parse(JSON.stringify(choice)) });
  }

  /* ------------------------------ her kare ------------------------------ */
  function update(dt, t) {
    pots.update(dt, t);
    if (!open) { ring.update(dt, t); return; }
    // üstüne gelinen parça hafifçe kalkar
    items.forEach((it) => {
      const want = it === hoverItem && !drag ? 0.008 : 0;
      it.holder.position.z += ((STEPS[step].key === 'sticker' ? 0.0012 : 0.006) + want - it.holder.position.z) * Math.min(1, dt * 12);
    });
    if (drag) {
      drag.root.position.lerp(drag.target, 1 - Math.exp(-dt * 16));
      drag.near = isNear();
      drag.anchor = anchorWorld(drag.key);
    }
    const sk = STEPS[step].key;
    if (sk !== 'coat') ring.sprite.position.copy(anchorWorld(sk));
    ring.set(sk !== 'coat', drag ? drag.near : false);
    ring.update(dt, t);
  }

  return {
    update,
    get open() { return open; },
    get dragging() { return !!(drag || orbit); },
    start(t) {
      toy = t;
      open = true;
      showDesk(true);
      step = STEPS.findIndex((s) => !choice[s.key]);
      if (step < 0) step = STEPS.length - 1;
      renderStep();
    },
    stop() {
      open = false;
      press = drag = orbit = null;
      ring.set(false, false);
      ui.tip.classList.add('hidden');
      showDesk(false);
    },
    reset() { for (const k in choice) delete choice[k]; Object.assign(colorIdx, CONFIG.defaultColor); }
  };

  /* ============================ 3D tezgâh parçaları ============================ */
  function buildStand() {
    const root = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: '#9a6a45', roughness: 0.7 });
    const woodD = new THREE.MeshStandardMaterial({ color: '#6e4630', roughness: 0.75 });
    root.add(mesh(new RoundedBoxGeometry(0.18, 0.012, 0.075, 2, 0.003), wood, 0, 0.006, 0));
    const leg = mesh(new THREE.BoxGeometry(0.012, 0.11, 0.01), woodD, 0, 0.055, -0.066);
    leg.rotation.x = 0.45;
    root.add(leg);
    const board = new THREE.Group();
    board.position.set(0, 0.098, -0.012);
    board.rotation.x = -0.62;
    root.add(board);
    board.add(mesh(new RoundedBoxGeometry(0.175, 0.19, 0.006, 2, 0.002), woodD, 0, 0, -0.004));
    board.add(mesh(new THREE.BoxGeometry(0.175, 0.01, 0.02), wood, 0, -0.098, 0.006));

    // maket çerçevesi (boyanmamış plastik)
    const runnerMat = new THREE.MeshPhysicalMaterial({ color: '#cdbdc3', roughness: 0.35, clearcoat: 0.5 });
    const frame = new THREE.Group();
    const W = 0.15, H = 0.165, r = 0.0021;
    const bar = (x1, y1, x2, y2, rr = r) => {
      const len = Math.hypot(x2 - x1, y2 - y1);
      const m = mesh(new THREE.CylinderGeometry(rr, rr, len, 10), runnerMat, (x1 + x2) / 2, (y1 + y2) / 2, 0.006);
      m.rotation.z = Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2;
      frame.add(m);
    };
    bar(-W / 2, -H / 2, W / 2, -H / 2); bar(-W / 2, H / 2, W / 2, H / 2); bar(-W / 2, -H / 2, -W / 2, H / 2); bar(W / 2, -H / 2, W / 2, H / 2);
    bar(-W / 2, H / 6, W / 2, H / 6, r * 0.8); bar(-W / 2, -H / 6, W / 2, -H / 6, r * 0.8); bar(0, -H / 2, 0, H / 2, r * 0.8);
    const cells = [];
    [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]].forEach(([sx, sy], i) => {
      const cx = (sx * W) / 4, cy = (sy * H) / 3;
      cells.push(new THREE.Vector2(cx, cy));
      // döküm kanalı (parçayı çerçeveye bağlayan küçük çıkıntılar)
      bar(cx - W / 4, cy, cx - W / 4 + 0.008, cy, 0.0009);
      bar(cx + W / 4 - 0.008, cy, cx + W / 4, cy, 0.0009);
      const tag = mesh(new THREE.PlaneGeometry(0.018, 0.008), new THREE.MeshStandardMaterial({ map: T.labelTex('A' + (i + 1)), roughness: 0.6 }), cx - W / 4 + 0.012, cy + H / 6 - 0.007, 0.0085);
      frame.add(tag);
    });
    board.add(frame);

    // çıkartma kâğıdı
    const sheet = new THREE.Group();
    const paperTex = T.canvasTex(256, 290, (g, w, h) => {
      g.fillStyle = '#fbf6ee'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(180,140,150,.5)'; g.setLineDash([6, 6]); g.lineWidth = 2; g.strokeRect(10, 10, w - 20, h - 20);
    });
    sheet.add(mesh(new THREE.PlaneGeometry(0.15, 0.17), new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.85 }), 0, 0, 0.0005));
    const sheetCells = [];
    for (let rr = 0; rr < 4; rr++) for (let cc = 0; cc < 4; cc++) sheetCells.push(new THREE.Vector2(-0.054 + cc * 0.036, 0.06 - rr * 0.04));
    board.add(sheet);
    sheet.visible = false;
    root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    return { root, board, frame, cells, sheet, sheetCells };
  }

  // kavanozun üstünde renklerin girdabı
  function swirlTex(cols) {
    return T.canvasTex(128, 128, (g, w) => {
      const cx = w / 2;
      g.fillStyle = cols[0]; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 18; i++) {
        g.strokeStyle = cols[i % cols.length]; g.lineWidth = 9; g.lineCap = 'round';
        g.beginPath();
        const a0 = (i / 18) * Math.PI * 2;
        for (let k = 0; k <= 30; k++) { const t = k / 30, a = a0 + t * 4, r = t * w * 0.5; g.lineTo(cx + Math.cos(a) * r, cx + Math.sin(a) * r); }
        g.stroke();
      }
    });
  }

  function buildPots() {
    const root = new THREE.Group();
    const list = [];
    const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transmission: 1, thickness: 0.002, ior: 1.45 });
    const brass = new THREE.MeshStandardMaterial({ color: CONFIG.colors.brass, metalness: 1, roughness: 0.3 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const PAL0 = CONFIG.palette;
    const n = PAL0.length;
    PAL0.forEach((p, i) => {
      const g = new THREE.Group();
      const a = (i / (n - 1) - 0.5) * 1.05;
      g.position.set(-0.03 + Math.sin(a) * 0.3, 0.003, 0.215 - Math.cos(a) * 0.075);
      const inner = new THREE.Group();
      g.add(inner);
      inner.add(mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.02, 32, 1, true), glass, 0, 0.01, 0));
      inner.add(mesh(new THREE.CylinderGeometry(0.0128, 0.0128, 0.0015, 32), glass, 0, 0.00075, 0));
      const paint = new THREE.MeshPhysicalMaterial({ color: p.c[0], roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
      const swirl = new THREE.MeshPhysicalMaterial({ map: swirlTex(p.c), roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06 });
      inner.add(mesh(new THREE.CylinderGeometry(0.0126, 0.0126, 0.014, 32), paint, 0, 0.0085, 0));
      const top = mesh(new THREE.SphereGeometry(0.0126, 32, 8, 0, Math.PI * 2, 0, 0.35), swirl, 0, 0.0115, 0);
      top.scale.y = 0.4;
      inner.add(top);
      const rim = mesh(new THREE.TorusGeometry(0.0138, 0.0013, 8, 40), brass, 0, 0.02, 0);
      rim.rotation.x = Math.PI / 2;
      inner.add(rim);
      const halo = mesh(new THREE.RingGeometry(0.016, 0.022, 40), glowMat.clone(), 0, 0.0008, 0);
      halo.rotation.x = -Math.PI / 2;
      g.add(halo);
      g.userData.pot = i;
      g.traverse((m) => { if (m.isMesh) { m.userData.pot = i; m.castShadow = m !== halo; } });
      root.add(g);
      list.push({ group: g, inner, halo, lift: 0, paint, swirl });
    });
    let sel = -1, cur = null;
    return {
      root, list,
      select(i) { sel = i; },
      setPalette(pal, hide) {
        list.forEach((p) => (p.group.visible = !hide));
        if (cur === pal) return;
        cur = pal;
        list.forEach((p, i) => {
          const c = pal[i % pal.length].c;
          const cols = c.length > 1 ? c : [c[0], '#' + new THREE.Color(c[0]).lerp(new THREE.Color('#ffffff'), 0.4).getHexString()];
          p.paint.color.set(c[0]);
          p.swirl.map = swirlTex(cols); p.swirl.needsUpdate = true;
        });
      },
      update(dt, t) {
        list.forEach((p, i) => {
          const want = i === sel ? 1 : i === hoverPot ? 0.45 : 0;
          p.lift += (want - p.lift) * Math.min(1, dt * 10);
          p.inner.position.y = p.lift * 0.006 + (i === sel ? Math.sin(t * 3) * 0.0012 : 0);
          p.halo.material.opacity = i === sel ? 0.75 + Math.sin(t * 3) * 0.2 : p.lift * 0.4;
        });
      }
    };
  }
}
