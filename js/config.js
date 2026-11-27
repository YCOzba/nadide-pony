/* =========================================================================
   Nadide'nin Doğum Günü Pony Atölyesi — TÜM AYARLAR BURADA
   Yazılar, doğum günü mesajı, renkler, pony gövdeleri ve parçalar.
   (3D sahnede birimler metredir: masa ~1.8 m genişliğinde.)
   ========================================================================= */
export const CONFIG = {
  name: 'Nadide',

  texts: {
    pageTitle: "Nadide'nin Pony Atölyesi",
    loading: 'Atölye hazırlanıyor',
    giftHint: 'Hediyeni aç',
    giftTag: 'Nadide',
    workshopSign: 'Pony Atölyesi',
    workshopSub: 'Nadide · 2026',
    workshopReady: 'Atölye hazır ✨',
    toyHint: 'Dokun ve süsle',
    stepLabel: 'Adım',
    prev: '← Geri',
    next: 'İleri →',
    done: 'Bitti! 🎉',
    finished: 'Harika oldu! ✨',
    birthdaySub: 'Ponylerin artık masanda yaşıyor ✨',
    newPony: 'Yeni pony yap ➕',
    photo: '📷 Fotoğrafını kaydet',
    replay: 'Hediyeyi yeniden aç',
    photoCaption: "Nadide'nin Pony Atölyesi",
    photoFile: 'nadide-pony-atolyesi.png',
    photoSave: 'Fotoğrafın hazır! Resme sağ tıklayıp (telefonda basılı tutup) kaydedebilirsin.',
    alive: 'Canlandı! 💫',
    backToTable: '← Masaya dön',
    newPonyLabel: 'Yeni oyuncak',
    birthdayMessage: 'İyi ki doğdun Nadide! 💖',
    muteOn: 'Sesi kapat',
    muteOff: 'Sesi aç',
    paintNames: ['GÜL', 'BAL', 'GÖK', 'LİLA', 'NANE']
  },

  /* ---------------- Oyuncak pony gövdeleri (DEĞİŞTİRİLEMEZ kısımlar) ----------------
     kind: 'earth' (sade) | 'pegasus' (kanatlı) | 'unicorn' (boynuzlu)
     finish: 'satin' | 'pearl' (sedef) | 'glitter' (simli)
     shape: len gövde uzunluğu, girth kalınlık, leg bacak boyu, head kafa (1 = normal)  */
  bodies: [
    { id: 'leylak', name: 'Leylak', kind: 'unicorn', finish: 'satin', coat: '#eeb0e8', muzzle: '#f5c6ef', hoof: '#e2a0dc', blush: '#ff9cc8', shape: { len: 1, girth: 1, leg: 1, head: 1 } },
    { id: 'limon', name: 'Limon', kind: 'pegasus', finish: 'satin', coat: '#fbe58c', muzzle: '#fdf0b4', hoof: '#f1d779', blush: '#ffb0a8', shape: { len: 1.04, girth: 0.96, leg: 1.04, head: 0.97 } },
    { id: 'gul', name: 'Gül', kind: 'pegasus', finish: 'satin', coat: '#f3a3dd', muzzle: '#f8c2e9', hoof: '#e894d2', blush: '#ff8fbf', shape: { len: 0.98, girth: 1.02, leg: 0.98, head: 1.02 } },
    { id: 'inci', name: 'İnci', kind: 'earth', finish: 'pearl', coat: '#fbf6f4', muzzle: '#ffffff', hoof: '#f0e6ec', blush: '#ffb6cf', shape: { len: 1, girth: 0.97, leg: 1.06, head: 0.98 } },
    { id: 'lavanta', name: 'Lavanta', kind: 'earth', finish: 'satin', coat: '#c9a9ec', muzzle: '#dcc5f4', hoof: '#bb98e2', blush: '#ff9cc8', shape: { len: 0.95, girth: 1.05, leg: 0.93, head: 1.05 } },
    { id: 'simli', name: 'Simli', kind: 'earth', finish: 'glitter', coat: '#e2459f', muzzle: '#ea68b4', hoof: '#d63a92', blush: '#ffb0d8', shape: { len: 1, girth: 1, leg: 1, head: 1 } }
  ],

  /* ---------------- Süsleme adımları ve parça seçenekleri ---------------- */
  steps: [
    { key: 'coat', title: 'Tüy rengi', hint: 'Bir boya kavanozuna dokun — oyuncak o renge boyanır' },
    { key: 'tail', title: 'Kuyruk', hint: 'Bir boya seç, sonra kuyruğu arkadaki yuvaya sürükle' },
    { key: 'mane', title: 'Yele', hint: 'Bir boya seç, sonra yeleyi başının üstüne sürükle' },
    { key: 'eye', title: 'Göz rengi', hint: 'Gözü yüzündeki çukura sürükle — ya da sadece dokun' },
    { key: 'sticker', title: 'Çıkartma', hint: 'Bir çıkartma seç ve kalçasına yapıştır' }
  ],
  options: {
    tail: [
      { id: 'wavy', name: 'Dalgalı' }, { id: 'curly', name: 'Bukleli' }, { id: 'straight', name: 'İpeksi' },
      { id: 'fluffy', name: 'Kabarık' }, { id: 'braid', name: 'Örgülü' }, { id: 'corkscrew', name: 'Yaylı' }
    ],
    mane: [
      { id: 'wavy', name: 'Dalgalı' }, { id: 'curly', name: 'Bukleli' }, { id: 'straight', name: 'İpeksi' },
      { id: 'fluffy', name: 'Kabarık' }, { id: 'braid', name: 'Örgülü' }, { id: 'spiky', name: 'Tepeli' }
    ],
    eye: [
      { id: 'round', name: 'Klasik' }, { id: 'star', name: 'Yıldızlı' }, { id: 'heart', name: 'Kalpli' },
      { id: 'sparkle', name: 'Işıltılı' }, { id: 'diamond', name: 'Elmas' }, { id: 'flower', name: 'Çiçekli' }
    ],
    // assets/stickers/<id>.png
    sticker: [
      { id: 'elma', name: 'Elmalar' }, { id: 'kelebek', name: 'Kelebekler' }, { id: 'balon', name: 'Balonlar' }, { id: 'elmas', name: 'Elmaslar' },
      { id: 'tuy', name: 'Tüy' }, { id: 'yildiz', name: 'Yıldız' }, { id: 'yaprak', name: 'Yaprak' }, { id: 'hilal', name: 'Hilal' },
      { id: 'top', name: 'Plaj topu' }, { id: 'havuc', name: 'Havuç' }, { id: 'meyve', name: 'Meyveler' }, { id: 'gunes', name: 'Güneş' },
      { id: 'parsomen', name: 'Parşömen' }, { id: 'degnek', name: 'Sihirli değnek' }, { id: 'palmiye', name: 'Palmiye' }, { id: 'ugurbocegi', name: 'Uğur böceği' }
    ]
  },
  // tüy (gövde) boyaları
  coatPalette: [
    { c: ['#f3b4e6'], n: 'Pembe Leylak' }, { c: ['#fbe68f'], n: 'Tereyağı' }, { c: ['#f7a8c8'], n: 'Şeker Pembe' }, { c: ['#fbf7f4'], n: 'İnci Beyaz' },
    { c: ['#c8abee'], n: 'Lavanta' }, { c: ['#a9dcf4'], n: 'Gök Mavisi' }, { c: ['#b5e7c8'], n: 'Nane' }, { c: ['#ffc59e'], n: 'Şeftali' },
    { c: ['#e2459f'], n: 'Fuşya' }, { c: ['#9aa3c9'], n: 'Gece Grisi' }
  ],
  // boya kavanozları: her biri çok tonlu bir saç/göz boyası (2–3 renk, saçta şerit şerit karışır)
  palette: [
    { c: ['#ff8fbf', '#ffd36b', '#c88cff'], n: 'Gün Batımı' },
    { c: ['#5fd6ea', '#5a7ff2', '#a65fe6'], n: 'Okyanus' },
    { c: ['#ff9ccf', '#ffd9ec', '#ffffff'], n: 'Pamuk Şeker' },
    { c: ['#dcaaff', '#a463ea', '#f3d6ff'], n: 'Lavanta' },
    { c: ['#ff5fa2', '#ff9cc6', '#ffd0e4'], n: 'Gül' },
    { c: ['#ff7aa8', '#ffd36b', '#7fd8b0', '#7fb2ff'], n: 'Gökkuşağı' },
    { c: ['#9ff0d4', '#4fcfb4', '#e8fff6'], n: 'Nane' },
    { c: ['#ffc85a', '#ff9a6a', '#fff0b8'], n: 'Bal' },
    { c: ['#6b5cff', '#b46cff', '#ff8ad8'], n: 'Gece' },
    { c: ['#ffffff', '#efe4ff', '#ffd6ee'], n: 'İnci' }
  ],
  defaultColor: { coat: 0, tail: 0, mane: 0, eye: 1, sticker: 4 },

  colors: {
    // arayüz
    uiAccent: '#b8466f',
    uiText: '#4e2236',
    uiPaper: '#fff7ef',
    uiGold: '#c9a35b',
    uiBg: '#1c0a12',

    // oda
    wall: '#b98196',
    lampLight: '#ffcf9a',
    fairy: ['#ffcf8a', '#ffb0c4', '#ffe2b0', '#ff98b8', '#ffc59a'],

    // malzemeler
    brass: '#c9a15a',
    lampShade: '#cf7591',
    ceramic: '#f1e6dc',
    glaze: '#d98ea3',
    leather: '#8e3f4e',
    journal: '#8a3a4d',
    books: ['#8fa98c', '#c9798f', '#e9dcc6', '#7f6596'],
    candleGlass: '#e3a86a',
    wax: '#fbefe0',
    succulent: '#8fb48d',
    petals: ['#e9a0b3', '#d77a95', '#f3c2cf'],

    // hediye
    giftPaper: '#e9b6c3',
    giftPaperLight: '#f3cdd7',
    giftInside: '#6e2340',
    ribbon: '#9e3556',
    tag: '#e6d0ac',

    // bomba
    bomb: '#e0518b',
    fuse: '#7a5238',

    // duman
    smokeFill: '#f2a9c4',
    smoke: [
      ['#f08fb8', '#ffd9e8'],
      ['#e872a6', '#ffc4dc'],
      ['#f5a9c9', '#fff0f6'],
      ['#d9628f', '#ffb8d4'],
      ['#f7a3bd', '#ffe6ee']
    ],
    sparkle: ['#ffffff', '#ffe6a8', '#ffe0ee'],

    // atölye
    mat: '#5e2a40',
    matLine: '#f6dbe4',
    velvet: '#7e2f4a',
    plaque: '#4a2a20',
    plaqueText: '#f1d394',
    paints: ['#e48aa2', '#e7c27a', '#8fbcd6', '#b49ad6', '#94c9ab'],
    spools: ['#e48aa2', '#9fb59a', '#e7c27a', '#b9a2d6'],
    pegboard: '#d8bea3',
    beads: ['#e7a07f', '#b9a2d6', '#e48aa2', '#9fb59a', '#f1d394', '#ffffff']
  },

  perf: {
    maxSmokePuffs: 80
  }
};
