/* Akış: masa → hediye → pembe duman → atölye → oyuncağı süsle → canlanır → masada yaşar.
   Test için: ?scene=1 masa, ?scene=2 hediyeyi otomatik aç, ?scene=3 doğrudan atölye
              ?body=0..3 belirli bir gövde, ?zoom=1 açılışta oyuncağa yaklaş, ?reset=1 kayıtları sil */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createEngine } from './engine.js';
import { loadAssets } from './assets.js';
import { buildWorld } from './world.js';
import { buildGift } from './gift.js';
import { buildToy, loadPonyModels } from './toy.js';
import { createBuilder } from './builder.js';
import { createLife, assemble, makeAlive, hopOffTurntable } from './life.js';
import { sparkleBurst } from './fx.js';
import { setBlink } from './parts.js';
import { runConfetti } from './confetti.js';
import { audio } from './audio.js';
import { runSmoke } from './smoke.js';
import { tween, ease, wait } from './tween.js';

const $ = (s) => document.querySelector(s);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
const TX = CONFIG.texts;
const SAVE_KEY = 'nadide-pony-atolyesi-v1';

const state = { mode: 'desk', busy: true, zoomed: false, ponies: [], birthdayShown: false };
const ui = {
  hint: $('#hint'), hintText: $('#hint .hint-inner'), topHint: $('#topHint'), loader: $('#loader'), bar: $('#loader .bar i'),
  builder: $('#builder'), back: $('#backBtn'), mute: $('#muteBtn'), replay: $('#replayBtn'),
  actions: $('#actions'), photo: $('#photoBtn'), newPony: $('#newPonyBtn'),
  birthday: $('#birthday'), confetti: $('#confetti'), flash: $('#flash')
};

/* ------------------------------ kayıt ------------------------------ */
function loadSave() {
  try {
    if (params.get('reset') === '1') localStorage.removeItem(SAVE_KEY);
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (d && Array.isArray(d.ponies)) { state.ponies = d.ponies.filter((p) => p && CONFIG.bodies[p.body]); state.birthdayShown = !!d.birthdayShown; }
  } catch (e) {}
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ ponies: state.ponies, birthdayShown: state.birthdayShown })); } catch (e) {}
}

/* ------------------------------ kamera ------------------------------ */
const VIEW_DESK = { pos: new THREE.Vector3(0, 0.5, 0.84), target: new THREE.Vector3(0, 0.035, -0.06) };
const cam = { pos: VIEW_DESK.pos.clone(), target: VIEW_DESK.target.clone(), mouse: new THREE.Vector2(), par: new THREE.Vector2() };

let engine, world, gift, toy, builder, life, ponyLayer;

async function boot() {
  applyConfig();
  loadSave();
  engine = createEngine($('#gl'));
  const [assets] = await Promise.all([
    loadAssets(engine.renderer, (p) => (ui.bar.style.width = Math.round(p * 100) + '%')),
    loadPonyModels()
  ]);
  world = buildWorld(engine, assets);
  ponyLayer = new THREE.Group();
  world.root.add(ponyLayer);
  gift = buildGift(world.M);
  gift.root.position.set(0, 0, 0.03);
  world.root.add(gift.root);
  builder = createBuilder({ engine, world, audio, reduced, onDone: finishToy });
  life = createLife({ engine, layer: ponyLayer, audio, reduced });

  // kayıtlı ponyler varsa doğrudan atölyeye
  let replay = false;
  try { replay = sessionStorage.getItem('np-replay') === '1'; sessionStorage.removeItem('np-replay'); } catch (e) {}
  const scene = parseInt(params.get('scene') || (replay || !state.ponies.length ? '1' : '3'), 10);
  if (scene >= 3) enterWorkshop();

  engine.onUpdate(update);
  applyCamera();
  engine.renderer.compile(engine.scene, engine.camera);
  engine.start();

  requestAnimationFrame(() => {
    ui.loader.classList.add('done');
    state.busy = false;
    if (state.mode === 'desk') showHint(TX.giftHint);
    else afterWorkshopReady();
    if (scene === 2) setTimeout(openGift, 900);
    if (scene >= 3 && params.get('zoom') === '1' && toy) setTimeout(zoomIn, 600);
  });
  bindInput();
}

function applyConfig() {
  document.title = TX.pageTitle;
  const r = document.documentElement.style;
  r.setProperty('--ui-accent', CONFIG.colors.uiAccent);
  r.setProperty('--ui-text', CONFIG.colors.uiText);
  r.setProperty('--ui-paper', CONFIG.colors.uiPaper);
  r.setProperty('--ui-gold', CONFIG.colors.uiGold);
  $('#loader .txt').textContent = TX.loading;
  ui.back.textContent = TX.backToTable;
  ui.photo.textContent = TX.photo;
  ui.newPony.textContent = TX.newPony;
  ui.replay.title = TX.replay;
  ui.replay.setAttribute('aria-label', TX.replay);
  $('#prevBtn').textContent = TX.prev;
}

/* ------------------------------ her kare ------------------------------ */
const tmpRight = new THREE.Vector3(), tmpUp = new THREE.Vector3(), tmpDir = new THREE.Vector3();
function applyCamera() {
  const c = engine.camera;
  // fareyle çok hafif kafa hareketi (masada oturuyormuşuz gibi)
  const amp = state.zoomed ? 0.005 : 0.016;
  tmpDir.copy(cam.target).sub(cam.pos).normalize();
  tmpRight.crossVectors(tmpDir, THREE.Object3D.DEFAULT_UP).normalize();
  tmpUp.crossVectors(tmpRight, tmpDir).normalize();
  c.position.copy(cam.pos).addScaledVector(tmpRight, cam.par.x * amp).addScaledVector(tmpUp, cam.par.y * amp * 0.6);
  c.lookAt(cam.target);
  engine.bokeh.uniforms.focus.value = c.position.distanceTo(cam.target);
}

function update(dt, t) {
  cam.par.lerp(cam.mouse, Math.min(1, dt * 2.5));
  applyCamera();
  world.update(dt, t);
  builder.update(dt, t);
  life.update(dt, t);
  if (gift && gift.root.parent) gift.update(dt, t);
  if (toy && state.mode === 'workshop' && !state.zoomed && !state.finishing) world.toyMount.rotation.y += dt * 0.3;
  placeHint();
}

function placeHint() {
  if (ui.hint.classList.contains('hidden')) return;
  let p = null;
  if (state.mode === 'desk' && gift.root.parent) p = gift.anchor();
  else if (toy) p = toy.anchor();
  if (!p) return;
  const s = engine.toScreen(p);
  ui.hint.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -100%)`;
}

function showHint(text) {
  ui.hintText.textContent = text;
  ui.hint.classList.remove('hidden');
  placeHint();
}
const hideHint = () => ui.hint.classList.add('hidden');

function showTop(text, ms) {
  ui.topHint.textContent = text;
  ui.topHint.classList.remove('hidden');
  clearTimeout(showTop.t);
  if (ms) showTop.t = setTimeout(() => ui.topHint.classList.add('hidden'), ms);
}

function refreshActions() {
  const show = state.mode === 'workshop' && !state.zoomed && !state.finishing;
  ui.actions.classList.toggle('hidden', !show);
  ui.photo.style.display = life && life.ponies.length ? '' : 'none';
  ui.newPony.style.display = toy ? 'none' : '';
}

/* ------------------------------ hediye ------------------------------ */
async function openGift() {
  if (state.busy || state.mode !== 'desk') return;
  state.busy = true;
  audio.unlock();
  hideHint();
  document.body.style.cursor = '';
  const scr = await gift.open(engine, audio, reduced);
  await runSmoke(scr.x, scr.y, { reduced, onFull: enterWorkshop });
  audio.play('chime');
  showTop(TX.workshopReady, 3500);
  state.busy = false;
  setTimeout(afterWorkshopReady, 700);
}

function randomBody() {
  const f = parseInt(params.get('body'), 10);
  if (f >= 0 && f < CONFIG.bodies.length) return f;
  return Math.floor(Math.random() * CONFIG.bodies.length);
}

function enterWorkshop() {
  state.mode = 'workshop';
  if (gift.root.parent) gift.root.parent.remove(gift.root);
  world.setMode('workshop');
  // kayıtlı ponyler masaya geri gelir
  for (const cfg of state.ponies) {
    const t = assemble(cfg);
    makeAlive(t, 0);
    life.add(t, cfg, { random: true });
  }
  if (!state.ponies.length) placeBlank(false);
  refreshActions();
}

function afterWorkshopReady() {
  if (state.zoomed) return;
  if (toy) showHint(TX.toyHint);
  refreshActions();
}

// döner kaideye yeni boş oyuncak
function placeBlank(animated) {
  toy = buildToy(randomBody());
  builder.reset();
  world.toyMount.add(toy.root);
  world.toyMount.rotation.y = -0.75;
  if (animated) {
    toy.root.scale.setScalar(0.001);
    audio.play('pop');
    tween(reduced ? 1 : 600, (e) => toy.root.scale.setScalar(Math.max(0.001, e)), ease.outBack);
    const c = new THREE.Vector3();
    world.turntable.getWorldPosition(c);
    sparkleBurst(engine.scene, c.add(new THREE.Vector3(0, 0.06, 0)), { count: 20, spread: 0.08 });
  }
  refreshActions();
}

/* ------------------------------ yakınlaşma ------------------------------ */
function zoomView() {
  const c = new THREE.Vector3();
  world.turntable.getWorldPosition(c);
  // sol: maket çerçevesi, orta: oyuncak, ön: boya kavanozları
  const target = c.clone().add(new THREE.Vector3(-0.08, 0.085, 0.04));
  const dir = VIEW_DESK.pos.clone().sub(VIEW_DESK.target).normalize();
  return { pos: target.clone().addScaledVector(dir, 0.7), target };
}

async function moveCamera(to, ms) {
  const p0 = cam.pos.clone(), t0 = cam.target.clone();
  await tween(reduced ? 1 : ms, (e) => {
    cam.pos.lerpVectors(p0, to.pos, e);
    cam.target.lerpVectors(t0, to.target, e);
  }, ease.inOut);
}

async function zoomIn() {
  if (state.busy || state.zoomed || state.mode !== 'workshop' || !toy) return;
  state.busy = true;
  state.zoomed = true;
  audio.unlock();
  audio.play('whoosh');
  hideHint();
  ui.topHint.classList.add('hidden');
  refreshActions();
  document.body.style.cursor = '';
  life.setZone('side');
  document.body.classList.add('zoomed');
  builder.start(toy);
  ui.builder.classList.add('open');
  await moveCamera(zoomView(), 1400);
  state.busy = false;
}

async function zoomOut() {
  if (state.busy || !state.zoomed) return;
  state.busy = true;
  audio.play('whoosh');
  builder.stop();
  ui.builder.classList.remove('open');
  state.zoomed = false;
  document.body.classList.remove('zoomed');
  life.setZone('all');
  await moveCamera(VIEW_DESK, 1300);
  state.busy = false;
  afterWorkshopReady();
}

/* ------------------------------ "Bitti" → canlanma ------------------------------ */
async function finishToy(cfg) {
  state.finishing = true;
  state.busy = true;
  ui.builder.classList.remove('open');
  builder.stop();
  await wait(700);
  state.zoomed = false;
  document.body.classList.remove('zoomed');
  audio.play('whoosh');
  await moveCamera(VIEW_DESK, 1400);

  // 1) oyuncak titrer, ışıldar ve canlanır
  const t = toy;
  audio.play('magic');
  const c = new THREE.Vector3();
  t.root.localToWorld(c.set(0, t.height * 0.5, 0));
  await tween(reduced ? 1 : 900, (e, k) => {
    const a = Math.sin(k * 60) * 0.035 * k;
    t.root.rotation.z = a;
    t.root.rotation.x = a * 0.6;
  }, ease.linear);
  t.root.rotation.set(0, 0, 0);
  sparkleBurst(engine.scene, c, { count: 40, spread: 0.14, size: 0.024, ms: 1200 });
  await makeAlive(t, reduced ? 1 : 900);
  showTop(TX.alive, 2500);
  // ilk göz kırpma + silkinme
  await tween(reduced ? 1 : 520, (e, k) => {
    setBlink(t, k > 0.15 && k < 0.4);
    t.head.rotation.x = Math.sin(k * Math.PI * 4) * 0.18 * (1 - k);
  }, ease.linear);

  // 2) kaideden zıplayıp masaya iner
  state.ponies.push(cfg);
  save();
  life.setZone('all');
  await hopOffTurntable(life, t, cfg, { engine, layer: ponyLayer, audio, reduced });
  toy = null;
  state.finishing = false;
  state.busy = false;

  // 3) ilk pony: doğum günü kutlaması
  if (!state.birthdayShown) {
    state.birthdayShown = true;
    save();
    celebrate();
  }
  refreshActions();
}

function celebrate() {
  audio.play('party');
  runConfetti(ui.confetti, { reduced });
  const el = ui.birthday;
  el.querySelector('.bd-text').innerHTML = [...TX.birthdayMessage].map((ch, i) => `<span style="animation-delay:${(i * 0.045).toFixed(3)}s">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
  el.querySelector('.bd-sub').textContent = TX.birthdaySub;
  el.classList.remove('hidden');
  el.classList.add('show');
  const close = () => { el.classList.add('hidden'); el.classList.remove('show'); };
  clearTimeout(celebrate.t);
  celebrate.t = setTimeout(close, 7500);
  el.onclick = close;
  // tüm ponyler sevinçle zıplar
  life.ponies.forEach((p, i) => setTimeout(() => life.hop(p, true), 300 + i * 150));
}

/* ------------------------------ fotoğraf ------------------------------ */
async function takePhoto() {
  if (state.busy) return;
  audio.unlock();
  audio.play('shutter');
  hideHint();
  engine.renderOnce();
  const shot = engine.renderer.domElement.toDataURL('image/png');
  ui.flash.classList.remove('go'); void ui.flash.offsetWidth; ui.flash.classList.add('go');
  const img = new Image();
  img.src = shot;
  await img.decode();
  // polaroid çerçeve + alt yazı
  const pad = Math.round(img.width * 0.035), bottom = Math.round(img.width * 0.11);
  const c = document.createElement('canvas');
  c.width = img.width + pad * 2; c.height = img.height + pad + bottom;
  const g = c.getContext('2d');
  g.fillStyle = '#fbf5ec'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, pad, pad);
  g.fillStyle = '#4e2236';
  g.textAlign = 'center';
  g.font = `italic 600 ${Math.round(bottom * 0.34)}px Fraunces, Georgia, serif`;
  g.fillText(TX.photoCaption, c.width / 2, img.height + pad + bottom * 0.48);
  g.font = `600 ${Math.round(bottom * 0.17)}px Nunito, sans-serif`;
  g.fillStyle = '#b8466f';
  const date = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  g.fillText(`${date} · ${life.ponies.length} pony 💖`, c.width / 2, img.height + pad + bottom * 0.78);
  // fotoğrafı ekranda göster (bazı ortamlarda indirme engelli: oradan sağ tık / basılı tut → kaydet)
  const url = c.toDataURL('image/png');
  const pv = $('#photoView');
  pv.querySelector('img').src = url;
  pv.classList.remove('hidden');
  try {
    const a = document.createElement('a');
    a.href = url; a.download = TX.photoFile;
    document.body.appendChild(a); a.click(); a.remove();
  } catch (e) {}
  if (toy) setTimeout(() => showHint(TX.toyHint), 600);
}

/* ------------------------------ girdi ------------------------------ */
function targets() {
  if (state.mode === 'desk' && gift.root.parent) return [gift.root];
  if (state.mode === 'workshop' && !state.zoomed) return (toy ? [toy.root] : []).concat(life.roots());
  return [];
}

function bindInput() {
  const canvas = $('#gl');
  canvas.addEventListener('pointermove', (e) => {
    cam.mouse.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
    if (state.busy || state.zoomed) return;
    const tg = targets();
    const hit = tg.length ? engine.pick(e.clientX, e.clientY, tg) : null;
    document.body.style.cursor = hit ? 'pointer' : '';
    if (state.mode === 'desk') gift.setHover(!!hit);
  });
  canvas.addEventListener('click', (e) => {
    audio.unlock();
    if (state.busy || state.zoomed) return;
    const tg = targets();
    const hit = tg.length ? engine.pick(e.clientX, e.clientY, tg) : null;
    if (!hit) return;
    if (state.mode === 'desk') return openGift();
    const p = life.find(hit.object);
    if (p) life.poke(p);
    else zoomIn();
  });
  ui.hint.addEventListener('click', () => (state.mode === 'desk' ? openGift() : zoomIn()));
  ui.back.addEventListener('click', zoomOut);
  ui.newPony.addEventListener('click', () => { if (!state.busy && !toy) { placeBlank(true); setTimeout(() => showHint(TX.toyHint), 500); } });
  ui.photo.addEventListener('click', takePhoto);
  ui.replay.addEventListener('click', () => { try { sessionStorage.setItem('np-replay', '1'); } catch (e) {} location.reload(); });
  $('#photoView .close').addEventListener('click', () => $('#photoView').classList.add('hidden'));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !builder.dragging) zoomOut();
    if ((e.key === 'Enter' || e.key === ' ') && !state.busy && document.activeElement === document.body) {
      if (state.mode === 'desk') openGift();
      else if (!state.zoomed && toy) zoomIn();
    }
  });
  ui.mute.addEventListener('click', () => { audio.unlock(); audio.setMuted(!audio.isMuted()); updateMute(); });
  updateMute();
}

function updateMute() {
  const m = audio.isMuted();
  ui.mute.textContent = m ? '🔇' : '🔊';
  ui.mute.setAttribute('aria-label', m ? TX.muteOff : TX.muteOn);
  ui.mute.title = m ? TX.muteOff : TX.muteOn;
}

boot().catch((err) => {
  console.error(err);
  $('#loader .txt').textContent = 'Bir şey ters gitti — sayfayı yenile 🙏';
});
