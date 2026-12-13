// Offline modules (Member 5). If a file is missing the page still works; it only logs a warning.
const offline = {
  registerServiceWorker() {},
  startAutoSync() {},
  addResult: async () => {},
  measureFeedback() {},
  getStats: () => ({})
};
await Promise.all([
  '../../offline/registerSW.js',
  '../../offline/syncManager.js',
  '../../offline/syncQueue.js',
  '../../offline/performance.js'
].map((path) => import(path).then((m) => Object.assign(offline, m)).catch(() => console.warn('Missing offline file:', path))));

/* ------------------------------------------------------------------ *
 * Activity content. Member 3's activity registry can replace this list
 * later. Each activity is a short round of questions. Text is stored in
 * English (en) and Bahasa Melayu (ms) through L().
 * ------------------------------------------------------------------ */
const L = (en, ms) => ({ en, ms });
const C = (emo, en, ms) => ({ emo, t: L(en, ms) });

const activities = [
  { id: 'literacy', emoji: '📚', tint: 'blue', name: L('Literacy', 'Literasi'), desc: L('Letters and words', 'Huruf dan perkataan'), items: [
    { pic: '🍎', q: L('What word matches this picture?', 'Perkataan mana sepadan dengan gambar ini?'), c: [C('🍎', 'Apple', 'Epal'), C('⚽', 'Ball', 'Bola')], a: 0, h: L('It is a fruit you can eat.', 'Ia buah yang boleh dimakan.') },
    { pic: '🐱', q: L('Which word is this animal?', 'Haiwan ini perkataan yang mana?'), c: [C('🐱', 'Cat', 'Kucing'), C('🐶', 'Dog', 'Anjing')], a: 0, h: L('It says meow.', 'Ia berbunyi meow.') },
    { pic: '☀️', q: L('What do you see in the sky?', 'Apa yang kamu nampak di langit?'), c: [C('🌙', 'Moon', 'Bulan'), C('☀️', 'Sun', 'Matahari')], a: 1, h: L('It is bright and warm.', 'Ia terang dan panas.') }
  ] },
  { id: 'numeracy', emoji: '🔢', tint: 'mint', name: L('Numeracy', 'Nombor'), desc: L('Counting and numbers', 'Mengira dan nombor'), items: [
    { pic: '🍎🍎🍎', q: L('How many apples can you count?', 'Berapa banyak epal yang kamu kira?'), c: [C('2️⃣', '2', '2'), C('3️⃣', '3', '3')], a: 1, h: L('Count one, two, three.', 'Kira satu, dua, tiga.') },
    { pic: '⭐⭐', q: L('How many stars are there?', 'Berapa banyak bintang?'), c: [C('2️⃣', '2', '2'), C('4️⃣', '4', '4')], a: 0, h: L('Point to each star.', 'Tunjuk setiap bintang.') },
    { pic: '🐟🐟🐟🐟', q: L('Count the fish.', 'Kira ikan-ikan itu.'), c: [C('3️⃣', '3', '3'), C('4️⃣', '4', '4'), C('5️⃣', '5', '5')], a: 1, h: L('Count slowly, one by one.', 'Kira perlahan-lahan, satu demi satu.') }
  ] },
  { id: 'cognitive', emoji: '🧩', tint: 'violet', name: L('Thinking', 'Berfikir'), desc: L('Shapes and puzzles', 'Bentuk dan teka-teki'), items: [
    { pic: '🔺', q: L('What shape is this?', 'Apakah bentuk ini?'), c: [C('⚪', 'Circle', 'Bulatan'), C('🔺', 'Triangle', 'Segitiga')], a: 1, h: L('It has three sides.', 'Ia ada tiga sisi.') },
    { pic: '🔴🔵🔴🔵❓', q: L('What comes next?', 'Apa yang seterusnya?'), c: [C('🔴', 'Red', 'Merah'), C('🔵', 'Blue', 'Biru')], a: 0, h: L('Red, blue, red, blue...', 'Merah, biru, merah, biru...') },
    { pic: '🟦', q: L('Which shape has four equal sides?', 'Bentuk mana ada empat sisi sama?'), c: [C('🟦', 'Square', 'Segi empat sama'), C('🔺', 'Triangle', 'Segitiga')], a: 0, h: L('Think of a window.', 'Fikir tentang tingkap.') }
  ] },
  { id: 'communication', emoji: '💬', tint: 'amber', name: L('Talking', 'Bercakap'), desc: L('Words for everyday needs', 'Perkataan untuk keperluan harian'), items: [
    { pic: '🙋', q: L('What can you say when you need help?', 'Apa yang boleh kamu cakap bila perlukan bantuan?'), c: [C('👋', 'Goodbye', 'Selamat tinggal'), C('🙋', 'Help, please', 'Tolong')], a: 1, h: L('Ask someone to help you.', 'Minta seseorang membantu kamu.') },
    { pic: '🎁', q: L('Someone gives you a gift. What do you say?', 'Seseorang beri hadiah. Apa kamu cakap?'), c: [C('🙏', 'Thank you', 'Terima kasih'), C('🤐', 'Nothing', 'Tiada')], a: 0, h: L('Be polite and kind.', 'Bersopan dan baik hati.') },
    { pic: '🌅', q: L('How do you greet someone in the morning?', 'Bagaimana kamu menyapa seseorang pada waktu pagi?'), c: [C('🌅', 'Good morning', 'Selamat pagi'), C('🌙', 'Good night', 'Selamat malam')], a: 0, h: L('The sun is just up.', 'Matahari baru terbit.') }
  ] },
  { id: 'daily-living', emoji: '🪥', tint: 'coral', name: L('Daily Life', 'Kehidupan Harian'), desc: L('Routines at home', 'Rutin di rumah'), items: [
    { pic: '🦷', q: L('What do you use to brush your teeth?', 'Apa yang kamu guna untuk memberus gigi?'), c: [C('🥄', 'Spoon', 'Sudu'), C('🪥', 'Toothbrush', 'Berus gigi')], a: 1, h: L('It has bristles.', 'Ia ada bulu berus.') },
    { pic: '🖐️🫧', q: L('What helps you wash your hands clean?', 'Apa yang membantu membasuh tangan hingga bersih?'), c: [C('🧼', 'Soap', 'Sabun'), C('📚', 'Book', 'Buku')], a: 0, h: L('It makes bubbles.', 'Ia menghasilkan buih.') },
    { pic: '🦶', q: L('What do you wear on your feet to go outside?', 'Apa yang kamu pakai di kaki untuk keluar?'), c: [C('🧢', 'Cap', 'Topi'), C('👟', 'Shoes', 'Kasut')], a: 1, h: L('They go on your feet.', 'Ia dipakai di kaki.') }
  ] },
  { id: 'social', emoji: '🤝', tint: 'teal', name: L('Friends', 'Kawan'), desc: L('Being kind to others', 'Berbuat baik kepada orang lain'), items: [
    { pic: '😊', q: L('How can you greet a friend?', 'Bagaimana kamu menyapa kawan?'), c: [C('👋', 'Wave hello', 'Lambai tangan'), C('🙈', 'Hide', 'Bersembunyi')], a: 0, h: L('Use your hand.', 'Guna tangan kamu.') },
    { pic: '🧸🧒', q: L('A friend wants to play with your toy. What can you do?', 'Kawan mahu main mainan kamu. Apa boleh kamu buat?'), c: [C('🤝', 'Share', 'Kongsi'), C('😠', 'Shout', 'Menjerit')], a: 0, h: L('Sharing makes friends happy.', 'Berkongsi membuat kawan gembira.') },
    { pic: '😢', q: L('Your friend is sad. What can you do?', 'Kawan kamu sedih. Apa boleh kamu buat?'), c: [C('🤗', 'Give a hug', 'Beri pelukan'), C('🏃', 'Run away', 'Lari pergi')], a: 0, h: L('Be kind and gentle.', 'Berbuat baik dan lembut.') }
  ] }
];

// Ocean friends: one collectable per activity, unlocked when the child earns a star in it.
const FRIENDS = {
  literacy: { emoji: '🐬', name: L('Splash the Dolphin', 'Splash si Lumba-lumba') },
  numeracy: { emoji: '🐠', name: L('Bubbles the Fish', 'Buih si Ikan') },
  cognitive: { emoji: '🐢', name: L('Tilly the Turtle', 'Tilly si Penyu') },
  communication: { emoji: '🐙', name: L('Ollie the Octopus', 'Ollie si Gurita') },
  'daily-living': { emoji: '🐋', name: L('Wally the Whale', 'Wally si Paus') },
  social: { emoji: '🦀', name: L('Cleo the Crab', 'Cleo si Ketam') }
};

/* ------------------------------------------------------------------ *
 * Interface text (English / Bahasa Melayu)
 * ------------------------------------------------------------------ */
const STR = {
  en: {
    skip: 'Skip to content', calm: 'Calm mode', settings: 'Settings', mySettings: 'My settings', language: 'Language',
    volume: 'Voice volume', textSize: 'Text size', sizeNormal: 'Normal', sizeBig: 'Big', sizeVeryBig: 'Very big',
    contrast: 'High contrast', reset: 'Reset my progress', eyebrow: "Today's learning",
    lead: "Choose an activity and let's play together.", choose: 'Choose an activity', tap: 'Tap a card to start',
    back: 'All activities', hear: 'Hear question', footer: 'PPDK Digital Learning Platform · Prototype',
    soundOn: 'Sound on', soundOff: 'Sound off', showHint: 'Show hint', hideHint: 'Hide hint',
    star: 'star', stars: 'stars', point: 'point', points: 'points',
    progress: (n, m) => `${n} of ${m} activities completed`,
    play: 'Play', again: 'Play again', done: 'Completed', great: ['Great job!', 'Super!', 'Well done!'], tryAgain: 'Try again',
    next: 'Next', finish: 'See my stars', qOf: (i, n) => `Question ${i} of ${n}`,
    resultTitle: 'Amazing!', starsEarned: (n) => `You earned ${n} ${n === 1 ? 'star' : 'stars'}`, pointsEarned: (p) => `+${p} points`,
    nextActivity: 'Next activity', toHome: 'Back to menu',
    friendsTitle: 'My ocean friends', friendsSub: 'Finish an activity to meet a new friend', locked: 'Play to unlock',
    metFriend: (n) => `You met ${n}!`,
    online: 'Online', offline: 'Offline · progress saved', resetConfirm: 'Reset all stars and points on this device?',
    morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening', friend: 'friend',
    idle: ['You can do it!', 'Take your time.', "Let's think together."], oops: 'Nice try! Look again.', cheer: 'Hooray!', owlLabel: 'PPDK Learn owl'
  },
  ms: {
    skip: 'Langkau ke kandungan', calm: 'Mod tenang', settings: 'Tetapan', mySettings: 'Tetapan saya', language: 'Bahasa',
    volume: 'Kelantangan suara', textSize: 'Saiz teks', sizeNormal: 'Biasa', sizeBig: 'Besar', sizeVeryBig: 'Sangat besar',
    contrast: 'Kontras tinggi', reset: 'Set semula kemajuan saya', eyebrow: 'Pembelajaran hari ini',
    lead: 'Pilih satu aktiviti dan mari bermain bersama.', choose: 'Pilih satu aktiviti', tap: 'Ketik kad untuk mula',
    back: 'Semua aktiviti', hear: 'Dengar soalan', footer: 'Platform Pembelajaran Digital PPDK · Prototaip',
    soundOn: 'Bunyi hidup', soundOff: 'Bunyi mati', showHint: 'Tunjuk petunjuk', hideHint: 'Sembunyi petunjuk',
    star: 'bintang', stars: 'bintang', point: 'mata', points: 'mata',
    progress: (n, m) => `${n} daripada ${m} aktiviti selesai`,
    play: 'Main', again: 'Main lagi', done: 'Selesai', great: ['Bagus!', 'Hebat!', 'Syabas!'], tryAgain: 'Cuba lagi',
    next: 'Seterusnya', finish: 'Lihat bintang saya', qOf: (i, n) => `Soalan ${i} daripada ${n}`,
    resultTitle: 'Hebat sekali!', starsEarned: (n) => `Kamu dapat ${n} bintang`, pointsEarned: (p) => `+${p} mata`,
    nextActivity: 'Aktiviti seterusnya', toHome: 'Kembali ke menu',
    friendsTitle: 'Kawan lautan saya', friendsSub: 'Habiskan satu aktiviti untuk berjumpa kawan baru', locked: 'Main untuk buka',
    metFriend: (n) => `Kamu berjumpa ${n}!`,
    online: 'Dalam talian', offline: 'Luar talian · kemajuan disimpan', resetConfirm: 'Set semula semua bintang dan mata pada peranti ini?',
    morning: 'Selamat pagi', afternoon: 'Selamat petang', evening: 'Selamat malam', friend: 'kawan',
    idle: ['Kamu pasti boleh!', 'Ambil masa kamu.', 'Mari kita fikir bersama.'], oops: 'Hampir betul! Cuba lihat lagi.', cheer: 'Hore!', owlLabel: 'Burung hantu PPDK Learn'
  }
};
let lang = 'en';
const t = (key, ...args) => {
  const v = (STR[lang] && STR[lang][key]) ?? STR.en[key];
  return typeof v === 'function' ? v(...args) : v;
};
const tx = (obj) => obj[lang] || obj.en;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/* ------------------------------------------------------------------ *
 * Icons and mascot
 * ------------------------------------------------------------------ */
const ICONS = {
  volume: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  'volume-off': '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
  sliders: '<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4"/>',
  'arrow-left': '<path d="m12 19-7-7 7-7M19 12H5"/>',
  'arrow-right': '<path d="M5 12h14M12 5l7 7-7 7"/>',
  star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>'
};
const $ = (id) => document.getElementById(id);
const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;
function paintIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
}

const OWL = `<svg class="owl" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
  <path d="M50 46 70 80 44 84z" fill="#e8791f"/><path d="M150 46 130 80 156 84z" fill="#e8791f"/>
  <ellipse cx="100" cy="188" rx="30" ry="6" fill="rgba(22,41,77,.12)"/>
  <ellipse cx="82" cy="184" rx="13" ry="6" fill="#ffd23f"/><ellipse cx="118" cy="184" rx="13" ry="6" fill="#ffd23f"/>
  <ellipse cx="100" cy="120" rx="64" ry="64" fill="#ff9f43"/>
  <ellipse cx="100" cy="142" rx="40" ry="40" fill="#fff4d6"/>
  <path d="M80 130q6 6 12 0M96 130q6 6 12 0M112 130q6 6 12 0M88 148q6 6 12 0M104 148q6 6 12 0M96 164q6 6 12 0" fill="none" stroke="#efd89a" stroke-width="3" stroke-linecap="round"/>
  <g class="wing wing-l"><ellipse cx="42" cy="126" rx="16" ry="36" fill="#e8791f" transform="rotate(10 42 126)"/></g>
  <g class="wing wing-r"><ellipse cx="158" cy="126" rx="16" ry="36" fill="#e8791f" transform="rotate(-10 158 126)"/></g>
  <g class="eye"><circle cx="74" cy="90" r="25" fill="#fff"/><circle class="pupil" cx="76" cy="92" r="12" fill="#16294d"/><circle cx="81" cy="87" r="4.5" fill="#fff"/></g>
  <g class="eye"><circle cx="126" cy="90" r="25" fill="#fff"/><circle class="pupil" cx="124" cy="92" r="12" fill="#16294d"/><circle cx="129" cy="87" r="4.5" fill="#fff"/></g>
  <path d="M91 104h18l-9 16z" fill="#ffd23f"/>
  <path d="M52 52Q100 30 148 52" fill="none" stroke="#e8452f" stroke-width="7" stroke-linecap="round"/>
  <rect x="58" y="38" width="84" height="24" rx="12" fill="#e8452f"/><circle cx="80" cy="50" r="8.5" fill="#bff3f6" stroke="#0b2545" stroke-width="3"/><circle cx="120" cy="50" r="8.5" fill="#bff3f6" stroke="#0b2545" stroke-width="3"/><path d="M76 47q3-3 7-2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M116 47q3-3 7-2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
  <circle cx="50" cy="110" r="8" fill="#ff9aa8" opacity=".6"/><circle cx="150" cy="110" r="8" fill="#ff9aa8" opacity=".6"/>
</svg>`;

function owlReact(host, state) {
  const svg = host.querySelector('.owl');
  if (!svg) return;
  svg.classList.remove('cheer', 'oops');
  void svg.getBoundingClientRect(); // restart the animation
  if (state) svg.classList.add(state);
}

/* ------------------------------------------------------------------ *
 * Sound effects (Web Audio: instant, no network, no speech delay)
 * ------------------------------------------------------------------ */
let soundOn = true;
let actx = null;
function audio() {
  if (!actx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) actx = new Ctx();
  }
  if (actx && actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(freq, at, dur, type, level) {
  const ctx = audio();
  if (!ctx) return;
  const vol = Number($('volume').value);
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t0 = ctx.currentTime + at;
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(level * vol, 0.0002), t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}
const SFX = {
  tap: () => tone(660, 0, 0.07, 'triangle', 0.12),
  good: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.085, 0.2, 'sine', 0.22)),
  retry: () => { tone(392, 0, 0.16, 'sine', 0.16); tone(349, 0.15, 0.24, 'sine', 0.16); },
  win: () => [523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.28, 'triangle', 0.2))
};
function sfx(name) {
  if (!soundOn || Number($('volume').value) === 0) return;
  try { SFX[name](); } catch (e) { /* audio unavailable */ }
}

function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  if (!soundOn || Number($('volume').value) === 0) return;
  const message = new SpeechSynthesisUtterance(text);
  message.lang = lang === 'ms' ? 'ms-MY' : 'en-US';
  message.rate = 0.85;
  message.volume = Number($('volume').value);
  speechSynthesis.speak(message);
}

/* ------------------------------------------------------------------ *
 * Confetti
 * ------------------------------------------------------------------ */
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const motionOff = () => document.body.classList.contains('calm') || reduceMotion();
const cv = $('confetti');
const cg = cv.getContext('2d');
let bits = [];
let raf = 0;
const COLORS = ['#e8452f', '#ffd23f', '#2fc7a0', '#1fa3d9', '#b983ff', '#ff9f43', '#ff7aa2'];
function burst(x, y, count = 70) {
  if (motionOff()) return;
  cv.width = innerWidth;
  cv.height = innerHeight;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 5 + Math.random() * 9;
    bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 6, r: 5 + Math.random() * 6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: COLORS[i % COLORS.length], life: 1 });
  }
  if (!raf) raf = requestAnimationFrame(tick);
}
function tick() {
  cg.clearRect(0, 0, cv.width, cv.height);
  bits = bits.filter((b) => b.life > 0 && b.y < cv.height + 20);
  bits.forEach((b) => {
    b.vy += 0.38; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.rot += b.vr; b.life -= 0.009;
    cg.save();
    cg.translate(b.x, b.y);
    cg.rotate(b.rot);
    cg.globalAlpha = Math.max(b.life, 0);
    cg.fillStyle = b.c;
    cg.fillRect(-b.r / 2, -b.r / 2, b.r, b.r * 0.6);
    cg.restore();
  });
  raf = bits.length ? requestAnimationFrame(tick) : 0;
  if (!bits.length) cg.clearRect(0, 0, cv.width, cv.height);
}

/* ------------------------------------------------------------------ *
 * Saved progress on this device (stars per activity and points)
 * ------------------------------------------------------------------ */
const PROGRESS_KEY = 'ppdk_progress';
let progress = { points: 0, done: {} };
try {
  const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY));
  if (saved && saved.done) progress = saved;
} catch (e) { /* start fresh */ }
function saveProgress() {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)); } catch (e) { /* storage unavailable */ }
}
const totalStars = () => Object.values(progress.done).reduce((a, b) => a + b, 0);
const studentId = () => { try { return sessionStorage.getItem('studentId') || 's1'; } catch (e) { return 's1'; } };

/* ------------------------------------------------------------------ *
 * Home screen
 * ------------------------------------------------------------------ */
let justUnlocked = null;
const starRow = (n) => `<span class="mini-stars" role="img" aria-label="${n} / 3 ${t('stars')}">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : 'off'}">★</span>`).join('')}</span>`;

function renderHome() {
  const stars = totalStars();
  const doneCount = Object.keys(progress.done).length;
  $('points').textContent = progress.points;
  $('stars').textContent = stars;
  $('starsWord').textContent = stars === 1 ? t('star') : t('stars');
  $('pointsWord').textContent = progress.points === 1 ? t('point') : t('points');
  $('progress').max = activities.length;
  $('progress').value = doneCount;
  $('progressLabel').textContent = t('progress', doneCount, activities.length);
  $('menu').innerHTML = '';
  activities.forEach((a) => {
    const got = progress.done[a.id] || 0;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `category t-${a.tint}`;
    button.setAttribute('aria-label', `${tx(a.name)}. ${tx(a.desc)}.`);
    button.innerHTML =
      `<span class="tile" aria-hidden="true">${a.emoji}</span>` +
      `<span class="name">${tx(a.name)}</span><span class="desc">${tx(a.desc)}</span>` +
      `<span class="card-foot"><span class="badge ${got ? 'done' : ''}">${got
        ? `<span class="ico" data-icon="check"></span>${t('done')}`
        : `${t('play')} <span class="ico" data-icon="arrow-right"></span>`}</span>${starRow(got)}</span>`;
    button.addEventListener('pointerdown', () => sfx('tap'));
    button.addEventListener('click', () => openActivity(a));
    $('menu').appendChild(button);
  });
  paintIcons($('menu'));

  $('friends').innerHTML = activities.map((a) => {
    const f = FRIENDS[a.id];
    const got = progress.done[a.id] || 0;
    return got
      ? `<div class="friend${justUnlocked === a.id ? ' is-new' : ''}"><span class="f-emoji" aria-hidden="true">${f.emoji}</span><span class="f-name">${tx(f.name)}</span>${starRow(got)}</div>`
      : `<div class="friend locked" aria-label="${tx(f.name)}: ${t('locked')}"><span class="f-emoji" aria-hidden="true">${f.emoji}</span><span class="f-name">?</span><span class="f-note">🔒 ${t('locked')}</span></div>`;
  }).join('');
  justUnlocked = null;
}

function goHome() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  $('activity').hidden = true;
  $('home').hidden = false;
  renderHome();
  window.scrollTo(0, 0);
}

/* ------------------------------------------------------------------ *
 * Activity round
 * ------------------------------------------------------------------ */
let round = null; // { a, qi, mistakes, points }
let question = null; // the question on screen
let wrongThisQ = 0;
let locked = false;

function openActivity(a) {
  round = { a, qi: 0, mistakes: 0, points: 0 };
  $('home').hidden = true;
  $('activity').hidden = false;
  $('activity').className = `t-${a.tint}`;
  $('result').hidden = true;
  $('quiz').hidden = false;
  showQuestion();
}

function shuffle(list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function showQuestion() {
  const { a, qi } = round;
  question = a.items[qi];
  wrongThisQ = 0;
  locked = false;
  $('activityTag').textContent = tx(a.name);
  $('qCount').textContent = t('qOf', qi + 1, a.items.length);
  $('steps').innerHTML = a.items.map((_, i) => `<span class="dot ${i < qi ? 'done' : i === qi ? 'now' : ''}"></span>`).join('');
  $('question').textContent = tx(question.q);
  $('picture').textContent = question.pic;
  $('picture').classList.toggle('small', [...question.pic].length > 6);
  $('picture').style.animation = 'none';
  void $('picture').offsetWidth;
  $('picture').style.animation = '';
  $('hint').textContent = tx(question.h);
  $('hint').hidden = true;
  $('hintBtn').setAttribute('aria-expanded', 'false');
  $('hintLabel').textContent = t('showHint');
  $('feedback').textContent = '';
  $('feedback').className = '';
  $('nextBtn').hidden = true;
  $('bubble').textContent = pick(t('idle'));
  owlReact($('quizOwl'), null);

  $('choices').innerHTML = '';
  shuffle(question.c.map((c, i) => ({ ...c, ok: i === question.a }))).forEach((opt) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'choice';
    button.dataset.ok = opt.ok ? '1' : '0';
    const emo = document.createElement('span');
    emo.className = 'emo';
    emo.setAttribute('aria-hidden', 'true');
    emo.textContent = opt.emo;
    const text = document.createElement('span');
    text.textContent = tx(opt.t);
    button.append(emo, text);
    // pointerdown so the child gets feedback the instant the screen is touched
    button.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button === 0) checkAnswer(e, button); });
    // keyboard / switch access fires click with detail 0
    button.addEventListener('click', (e) => { if (e.detail === 0) checkAnswer(e, button); });
    $('choices').appendChild(button);
  });
  window.scrollTo(0, 0);
  $('question').focus({ preventScroll: true });
  speak(tx(question.q));
}

window.ppdkLatency = [];
function checkAnswer(event, button) {
  if (locked || button.disabled) return;
  const correct = button.dataset.ok === '1';
  audio(); // unlock sound on the first touch
  button.classList.add(correct ? 'correct' : 'incorrect');
  button.disabled = true;
  sfx(correct ? 'good' : 'retry');
  $('feedback').className = correct ? 'good' : 'retry';
  $('feedback').innerHTML = `<span class="ico" data-icon="${correct ? 'star' : 'smile'}"></span><span>${correct ? pick(t('great')) : t('tryAgain')}</span>`;
  paintIcons($('feedback'));
  owlReact($('quizOwl'), correct ? 'cheer' : 'oops');
  $('bubble').textContent = correct ? t('cheer') : t('oops');
  // time from the touch to the first visual change
  window.ppdkLatency.push(Math.round((performance.now() - event.timeStamp) * 10) / 10);
  offline.measureFeedback(event);

  if (correct) {
    locked = true;
    document.querySelectorAll('.choice').forEach((b) => { b.disabled = true; });
    const r = button.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 50);
    const earned = wrongThisQ === 0 ? 10 : 5;
    round.points += earned;
    $('nextLabel').textContent = round.qi === round.a.items.length - 1 ? t('finish') : t('next');
    $('nextBtn').hidden = false;
    $('nextBtn').focus({ preventScroll: true });
    offline.addResult({
      studentId: studentId(), activityId: round.a.id, questionIndex: round.qi, correct: true, attempts: wrongThisQ + 1, points: earned
    }).catch((err) => console.error('Could not save result', err));
  } else {
    wrongThisQ++;
    round.mistakes++;
    if (wrongThisQ >= 2 && $('hint').hidden) toggleHint(true);
  }
  speak(correct ? $('feedback').textContent : t('tryAgain'));
}

function toggleHint(show) {
  $('hint').hidden = !show;
  $('hintBtn').setAttribute('aria-expanded', show);
  $('hintLabel').textContent = show ? t('hideHint') : t('showHint');
}

function nextStep() {
  if (round.qi < round.a.items.length - 1) {
    round.qi++;
    showQuestion();
  } else {
    showResult();
  }
}

function showResult() {
  const { a, mistakes, points } = round;
  const stars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
  const firstTime = !progress.done[a.id];
  progress.done[a.id] = Math.max(progress.done[a.id] || 0, stars);
  progress.points += points;
  saveProgress();

  $('quiz').hidden = true;
  $('result').hidden = false;
  $('resultOwl').innerHTML = OWL;
  $('resultTitle').textContent = t('resultTitle');
  $('resultStars').innerHTML = [1, 2, 3].map((i) => `<span class="${i <= stars ? 'on' : ''}" style="--i:${i - 1}">★</span>`).join('');
  $('resultStars').setAttribute('aria-label', t('starsEarned', stars));
  $('resultPoints').textContent = `${t('starsEarned', stars)} · ${t('pointsEarned', points)}`;
  // meeting a new ocean friend is the big reward for a first star in an activity
  const f = FRIENDS[a.id];
  $('resultFriend').hidden = !firstTime;
  if (firstTime) {
    justUnlocked = a.id;
    $('frEmoji').textContent = f.emoji;
    $('frText').textContent = t('metFriend', tx(f.name));
  }
  const more = activities.some((x) => !progress.done[x.id]);
  $('resultNextLabel').textContent = more ? t('nextActivity') : t('toHome');
  window.scrollTo(0, 0);
  owlReact($('resultOwl'), 'cheer');
  sfx('win');
  burst(innerWidth / 2, innerHeight * 0.35, 140);
  setTimeout(() => burst(innerWidth * 0.25, innerHeight * 0.4, 60), 250);
  setTimeout(() => burst(innerWidth * 0.75, innerHeight * 0.4, 60), 450);
  $('resultTitle').focus({ preventScroll: true });
  speak(`${t('resultTitle')} ${t('starsEarned', stars)}`);
}

/* ------------------------------------------------------------------ *
 * Buttons
 * ------------------------------------------------------------------ */
$('homeBtn').addEventListener('click', goHome);
$('resultHome').addEventListener('click', goHome);
$('nextBtn').addEventListener('click', nextStep);
$('resultNext').addEventListener('click', () => {
  const i = activities.indexOf(round.a);
  const order = [...activities.slice(i + 1), ...activities.slice(0, i)];
  const next = order.find((x) => !progress.done[x.id]);
  if (next) openActivity(next); else goHome();
});
$('listenBtn').addEventListener('click', () => { audio(); speak(tx(question.q)); });
$('hintBtn').addEventListener('click', () => toggleHint($('hint').hidden));
$('heroOwl').addEventListener('click', () => { audio(); owlReact($('heroOwl'), 'cheer'); sfx('good'); });

function paintSound() {
  $('soundIcon').dataset.icon = soundOn ? 'volume' : 'volume-off';
  paintIcons($('soundBtn'));
  $('soundLabel').textContent = soundOn ? t('soundOn') : t('soundOff');
  $('soundBtn').setAttribute('aria-pressed', soundOn);
}
$('soundBtn').addEventListener('click', () => {
  soundOn = !soundOn;
  paintSound();
  if (!soundOn && 'speechSynthesis' in window) speechSynthesis.cancel();
  applySettings();
});
$('calmBtn').addEventListener('click', () => {
  $('calmBtn').setAttribute('aria-pressed', document.body.classList.toggle('calm'));
  applySettings();
});
$('resetBtn').addEventListener('click', () => {
  if (!confirm(t('resetConfirm'))) return;
  progress = { points: 0, done: {} };
  saveProgress();
  toggleSettings(false);
  goHome();
});

/* Settings panel */
function toggleSettings(open) {
  $('settingsPanel').hidden = !open;
  $('settingsBtn').setAttribute('aria-expanded', open);
}
$('settingsBtn').addEventListener('click', () => toggleSettings($('settingsPanel').hidden));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('settingsPanel').hidden) { toggleSettings(false); $('settingsBtn').focus(); }
});
document.addEventListener('click', (e) => {
  if (!$('settingsPanel').hidden && !e.target.closest('.topbar-inner')) toggleSettings(false);
});

/* ------------------------------------------------------------------ *
 * Sensory settings, remembered on this device
 * ------------------------------------------------------------------ */
function applySettings() {
  document.documentElement.style.fontSize = $('textSize').value;
  document.body.classList.toggle('contrast', $('contrast').checked);
  try {
    localStorage.setItem('ppdk_sensory', JSON.stringify({
      volume: $('volume').value, textSize: $('textSize').value, contrast: $('contrast').checked,
      calm: document.body.classList.contains('calm'), sound: soundOn, lang
    }));
  } catch (e) { /* storage unavailable */ }
}
try {
  const saved = JSON.parse(localStorage.getItem('ppdk_sensory'));
  if (saved) {
    $('volume').value = saved.volume ?? 1;
    $('textSize').value = saved.textSize ?? '20px';
    $('contrast').checked = !!saved.contrast;
    document.body.classList.toggle('calm', !!saved.calm);
    $('calmBtn').setAttribute('aria-pressed', !!saved.calm);
    soundOn = saved.sound !== false;
    lang = saved.lang === 'ms' ? 'ms' : 'en';
  }
} catch (e) { /* use defaults */ }
['volume', 'textSize', 'contrast'].forEach((id) => $(id).addEventListener('change', applySettings));

/* Language */
function applyLang() {
  document.documentElement.lang = lang;
  $('lang').value = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $('heroOwl').setAttribute('aria-label', t('owlLabel'));
  const h = new Date().getHours();
  $('greetWord').textContent = h < 12 ? t('morning') : h < 18 ? t('afternoon') : t('evening');
  let name = '';
  try { name = sessionStorage.getItem('childName') || ''; } catch (e) { /* storage unavailable */ }
  $('childName').textContent = name || t('friend');
  paintSound();
  paintNet();
  renderHome();
  // redraw the current question in the new language (same question, choices reshuffled)
  if (round && !$('activity').hidden && !$('quiz').hidden) showQuestion();
}
$('lang').addEventListener('change', () => { lang = $('lang').value; applySettings(); applyLang(); });

/* Online / offline badge (the data itself is handled by Member 5's offline modules) */
function paintNet() {
  const on = navigator.onLine;
  $('net').textContent = on ? t('online') : t('offline');
  $('net').classList.toggle('off', !on);
}
addEventListener('online', paintNet);
addEventListener('offline', paintNet);

/* ------------------------------------------------------------------ *
 * Usability evidence for the report: run window.ppdkAudit() in the console
 * or press "Run usability check" in the footer on each screen.
 * ------------------------------------------------------------------ */
window.ppdkAudit = () => {
  const sel = 'button, a[href], select, input, [tabindex]:not([tabindex="-1"])';
  const rows = [...document.querySelectorAll(sel)].filter((el) => el.offsetParent !== null && !el.closest('[hidden]')).map((el) => {
    const r = el.getBoundingClientRect();
    return { element: (el.id ? '#' + el.id : el.className ? '.' + String(el.className).split(' ')[0] : el.tagName.toLowerCase()), width: Math.round(r.width), height: Math.round(r.height) };
  });
  const small = rows.filter((r) => Math.min(r.width, r.height) < 44);
  const choices = rows.filter((r) => r.element === '.choice');
  const lat = window.ppdkLatency.slice().sort((a, b) => a - b);
  const median = lat.length ? lat[Math.floor(lat.length / 2)] : null;
  const summary = {
    screen: $('home').hidden ? 'activity' : 'home',
    targets: rows.length,
    smallestTarget: rows.length ? Math.min(...rows.map((r) => Math.min(r.width, r.height))) + 'px' : 'n/a',
    below44px: small.map((r) => r.element),
    answerButtonSize: choices.length ? `${choices[0].width}x${choices[0].height}px` : 'open an activity to measure',
    feedbackMedianMs: median,
    feedbackSamples: lat.length
  };
  console.table(rows);
  console.log('Usability check', summary);
  return summary;
};
$('auditBtn').addEventListener('click', () => {
  const s = window.ppdkAudit();
  $('auditOut').hidden = false;
  $('auditOut').textContent =
    `Screen: ${s.screen}\nInteractive targets: ${s.targets}\nSmallest target: ${s.smallestTarget} (guideline 44px, ours aims for 64px+ on child buttons)\nTargets below 44px: ${s.below44px.length ? s.below44px.join(', ') : 'none'}\nAnswer button size: ${s.answerButtonSize}\nTouch-to-feedback median: ${s.feedbackMedianMs === null ? 'answer a question first' : s.feedbackMedianMs + ' ms'} (${s.feedbackSamples} samples)`;
});

/* ------------------------------------------------------------------ *
 * Start
 * ------------------------------------------------------------------ */
$('heroOwl').innerHTML = OWL;
$('quizOwl').innerHTML = OWL;
paintIcons();
applySettings();
applyLang();

offline.registerServiceWorker();
offline.startAutoSync();
window.ppdkStats = offline.getStats;