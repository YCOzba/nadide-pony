/* Hediye kutusu (açılabilir), saten kurdele, etiket ve içinden çıkan oyuncak bomba. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from './config.js';
import * as T from './assets.js';
import { tween, ease, wait } from './tween.js';

const C = CONFIG.colors;
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };

function heartShape(s) {
  const h = new THREE.Shape();
  h.moveTo(0, -0.9 * s);
  h.bezierCurveTo(-0.2 * s, -0.7 * s, -s, -0.2 * s, -s, 0.3 * s);
  h.bezierCurveTo(-s, 0.8 * s, -0.4 * s, 1.0 * s, 0, 0.5 * s);
  h.bezierCurveTo(0.4 * s, 1.0 * s, s, 0.8 * s, s, 0.3 * s);
  h.bezierCurveTo(s, -0.2 * s, 0.2 * s, -0.7 * s, 0, -0.9 * s);
  return h;
}

export function buildGift(M) {
  const W = 0.15, H = 0.1, D = 0.15, t = 0.003;
  const root = new THREE.Group();
  const bob = new THREE.Group();
  root.add(bob);

  const paperTex = T.giftPaperTex();
  paperTex.repeat.set(1.6, 1.6);
  const paper = new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.82 });
  const paperLid = new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.8, color: '#fff4f6' });
  const inside = new THREE.MeshStandardMaterial({ color: C.giftInside, roughness: 0.95 });
  const satin = new THREE.MeshPhysicalMaterial({ color: C.ribbon, roughness: 0.36, sheen: 1, sheenColor: new THREE.Color('#ff9ab8'), sheenRoughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.3 });

  // kutu: içi görünsün diye 5 ayrı duvar (dış yüz kâğıt, iç yüz koyu)
  const P = paper, I = inside;
  const box = new THREE.Group();
  box.add(mesh(new THREE.BoxGeometry(W, H, t), [P, P, P, P, P, I], 0, H / 2, D / 2 - t / 2));
  box.add(mesh(new THREE.BoxGeometry(W, H, t), [P, P, P, P, I, P], 0, H / 2, -D / 2 + t / 2));
  box.add(mesh(new THREE.BoxGeometry(t, H, D - 2 * t), [I, P, P, P, P, P], -W / 2 + t / 2, H / 2, 0));
  box.add(mesh(new THREE.BoxGeometry(t, H, D - 2 * t), [P, I, P, P, P, P], W / 2 - t / 2, H / 2, 0));
  box.add(mesh(new THREE.BoxGeometry(W, t, D), [P, P, I, P, P, P], 0, t / 2, 0));
  const rb = 0.024, rt = 0.0012;
  box.add(mesh(new THREE.BoxGeometry(rb, H, rt), satin, 0, H / 2, D / 2 + rt / 2));
  box.add(mesh(new THREE.BoxGeometry(rb, H, rt), satin, 0, H / 2, -D / 2 - rt / 2));
  box.add(mesh(new THREE.BoxGeometry(rt, H, rb), satin, -W / 2 - rt / 2, H / 2, 0));
  box.add(mesh(new THREE.BoxGeometry(rt, H, rb), satin, W / 2 + rt / 2, H / 2, 0));
  bob.add(box);

  // kapak
  const lid = new THREE.Group();
  const LW = W + 0.01, LD = D + 0.01, sk = 0.027, st = 0.0025;
  lid.add(mesh(new RoundedBoxGeometry(LW, 0.006, LD, 2, 0.0018), paperLid, 0, 0.003, 0));
  lid.add(mesh(new THREE.BoxGeometry(LW, sk, st), paperLid, 0, -sk / 2 + 0.003, LD / 2 - st / 2));
  lid.add(mesh(new THREE.BoxGeometry(LW, sk, st), paperLid, 0, -sk / 2 + 0.003, -LD / 2 + st / 2));
  lid.add(mesh(new THREE.BoxGeometry(st, sk, LD), paperLid, -LW / 2 + st / 2, -sk / 2 + 0.003, 0));
  lid.add(mesh(new THREE.BoxGeometry(st, sk, LD), paperLid, LW / 2 - st / 2, -sk / 2 + 0.003, 0));
  lid.add(mesh(new THREE.BoxGeometry(LW + 0.001, 0.0012, rb), satin, 0, 0.0066, 0));
  lid.add(mesh(new THREE.BoxGeometry(rb, 0.0012, LD + 0.001), satin, 0, 0.0066, 0));
  lid.add(mesh(new THREE.BoxGeometry(rb, sk, rt), satin, 0, -sk / 2 + 0.003, LD / 2 + rt / 2));
  lid.add(mesh(new THREE.BoxGeometry(rt, sk, rb), satin, LW / 2 + rt / 2, -sk / 2 + 0.003, 0));
  lid.add(mesh(new THREE.BoxGeometry(rt, sk, rb), satin, -LW / 2 - rt / 2, -sk / 2 + 0.003, 0));
  // fiyonk
  const loopGeo = new THREE.TorusGeometry(0.024, 0.0065, 16, 48);
  [-1, 1].forEach((s) => {
    const loop = mesh(loopGeo, satin, s * 0.023, 0.022, 0);
    loop.scale.set(1, 0.6, 0.38);
    loop.rotation.set(-0.95, s * 0.35, -s * 0.3);
    lid.add(loop);
    const tail = mesh(new THREE.BoxGeometry(0.012, 0.0014, 0.058), satin, s * 0.02, 0.0078, 0.03);
    tail.rotation.y = s * 0.42;
    lid.add(tail);
  });
  const knot = mesh(new THREE.SphereGeometry(0.011, 24, 16), satin, 0, 0.013, 0);
  knot.scale.set(1.1, 0.8, 0.95);
  lid.add(knot);
  // etiket
  const tag = mesh(new THREE.PlaneGeometry(0.052, 0.026), new THREE.MeshStandardMaterial({ map: T.tagTex(CONFIG.texts.giftTag), roughness: 0.85, side: THREE.DoubleSide }), W / 2 - 0.028, -0.015, LD / 2 + 0.003);
  tag.rotation.z = -0.18;
  lid.add(tag);
  lid.position.y = H + 0.001;
  bob.add(lid);

  // bomba
  const bomb = new THREE.Group();
  const ballMat = new THREE.MeshPhysicalMaterial({ color: C.bomb, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true });
  bomb.add(new THREE.Mesh(new THREE.SphereGeometry(0.036, 48, 32), ballMat));
  const band = mesh(new THREE.TorusGeometry(0.0362, 0.0032, 12, 80), M.brass);
  band.rotation.x = Math.PI / 2;
  bomb.add(band);
  const heart = new THREE.Mesh(new THREE.ExtrudeGeometry(heartShape(0.008), { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 3 }), M.brass);
  heart.position.set(0, -0.012, 0.0345);
  heart.rotation.x = -0.32;
  bomb.add(heart);
  bomb.add(mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.012, 32), M.brass, 0, 0.038, 0));
  const fuseCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.043, 0), new THREE.Vector3(0.004, 0.055, 0), new THREE.Vector3(0.014, 0.063, 0), new THREE.Vector3(0.012, 0.074, 0)]);
  bomb.add(new THREE.Mesh(new THREE.TubeGeometry(fuseCurve, 40, 0.0017, 8), new THREE.MeshStandardMaterial({ color: C.fuse, roughness: 0.95 })));
  const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glowTex('#fff6c8', 'rgba(255,150,40,0)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  spark.position.set(0.012, 0.076, 0);
  spark.scale.set(0.001, 0.001, 1);
  bomb.add(spark);
  const sparkLight = new THREE.PointLight('#ffb050', 0, 0.5, 2);
  sparkLight.position.copy(spark.position);
  bomb.add(sparkLight);
  bomb.position.y = 0.03;
  bomb.visible = false;
  bob.add(bomb);

  root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });

  let opening = false, hover = 0, hoverTarget = 0, sparkOn = false;

  function update(dt, time) {
    hover += (hoverTarget - hover) * Math.min(1, dt * 8);
    if (!opening) {
      const ph = time % 4.2;
      const w = ph > 3.3 ? Math.sin((ph - 3.3) * Math.PI * 4.4) * 0.045 * (1 - (ph - 3.3) / 0.9) : 0;
      bob.rotation.z = w;
      bob.position.y = Math.max(0, Math.sin(time * 2.2)) * 0.0025 + hover * 0.006;
      const s = 1 + hover * 0.03;
      bob.scale.set(s, s * (1 + Math.sin(time * 2.2) * 0.008), s);
    }
    if (sparkOn) {
      const f = 0.018 + Math.random() * 0.016;
      spark.scale.set(f, f, 1);
      sparkLight.intensity = 0.04 + Math.random() * 0.05;
    }
  }

  async function open(engine, audio, reduced) {
    opening = true;
    hoverTarget = 0;
    // 1) sallanır
    audio.play('rattle');
    await tween(reduced ? 300 : 800, (e, t) => {
      const k = 1 - t;
      bob.rotation.z = Math.sin(t * 52) * 0.06 * k;
      bob.rotation.x = Math.sin(t * 37) * 0.035 * k;
      bob.position.y = Math.abs(Math.sin(t * 26)) * 0.004 * k;
    }, ease.linear);
    bob.rotation.set(0, 0, 0);
    // 2) kapak fırlar, takla atıp masaya iner
    audio.play('pop');
    bomb.visible = true;
    const y0 = lid.position.y, landY = 0.0245;
    const lidDone = tween(reduced ? 400 : 1000, (e, t) => {
      lid.position.x = -0.21 * t;
      lid.position.z = 0.07 * t;
      lid.position.y = (1 - t) * y0 + t * landY + 0.2 * 4 * t * (1 - t);
      lid.rotation.z = Math.PI * 2 * t;
      lid.rotation.x = Math.sin(t * Math.PI) * 0.35;
    }, ease.linear).then(() => { audio.play('tap'); return tween(260, (e, t) => { lid.position.y = landY + Math.sin(t * Math.PI) * 0.008 * (1 - t); }, ease.linear); });
    await wait(150);
    // 3) bomba zıplar
    sparkOn = true;
    audio.play('boing');
    await tween(reduced ? 300 : 700, (e) => { bomb.position.y = 0.03 + 0.2 * e; }, ease.outBack);
    // 4) fitil cızırdar, bomba şişer
    audio.play('fuse', reduced ? 0.3 : 1);
    await tween(reduced ? 300 : 1000, (e, t) => {
      const s = 1 + 0.06 * Math.sin(t * 26) + 0.28 * t * t * t;
      bomb.scale.set(s * (1 + 0.05 * Math.sin(t * 31)), s * (1 - 0.05 * Math.sin(t * 31)), s);
      bomb.rotation.z = Math.sin(t * 19) * 0.12;
    }, ease.linear);
    await lidDone;
    // 5) PUF
    const wp = new THREE.Vector3();
    bomb.getWorldPosition(wp);
    const scr = engine.toScreen(wp);
    audio.play('poof');
    sparkOn = false;
    sparkLight.intensity = 0;
    tween(160, (e) => { const s = 1.3 + e; bomb.scale.set(s, s, s); ballMat.opacity = 1 - e; }, ease.out).then(() => (bomb.visible = false));
    return scr;
  }

  return {
    root,
    anchor: () => root.localToWorld(new THREE.Vector3(0, 0.15, 0)),
    setHover(h) { if (!opening) hoverTarget = h ? 1 : 0; },
    update,
    open,
    get opening() { return opening; }
  };
}
