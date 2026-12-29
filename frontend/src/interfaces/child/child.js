// Offline modules (Member 5). If a file is missing the page still works; it only logs a warning.
const offline = {
  registerServiceWorker() {},
  startAutoSync() {},
  getStats: () => ({})
};
await Promise.all([
  '../../offline/registerSW.js',
  '../../offline/syncManager.js',
  '../../offline/performance.js'
].map((path) => import(path).then((m) => Object.assign(offline, m)).catch(() => console.warn('Missing offline file:', path))));

// The teacher's choices for this child (Member 4): sensory settings and activity level.
// Loaded the same safe way: if it is missing or offline, the page works exactly as before.
const teacher = { activityQuery: () => '' };
await import('../../services/childProfile.js').then((m) => Object.assign(teacher, m)).catch(() => console.warn('Teacher settings not loaded'));

/* ------------------------------------------------------------------ *
 * Where the activities live. They are Member 3's work, so the child
 * page only links to them. If the page name changes, change this line.
 * The category id is sent as ?category=literacy (and so on) so that
 * Member 3's page can open the right group of activities.
 * ------------------------------------------------------------------ */
const ACTIVITY_PAGE = '../../activities/demo.html';

const L = (en, ms) => ({ en, ms });
// Navigation cards only. The activities themselves come from Member 3.
const CATEGORIES = [
  { id: 'literacy', emoji: '📚', tint: 'blue', name: L('Literacy', 'Literasi'), desc: L('Letters and words', 'Huruf dan perkataan') },
  { id: 'numeracy', emoji: '🔢', tint: 'mint', name: L('Numeracy', 'Nombor'), desc: L('Counting and numbers', 'Mengira dan nombor') },
  { id: 'cognitive', emoji: '🧩', tint: 'violet', name: L('Thinking', 'Berfikir'), desc: L('Shapes and puzzles', 'Bentuk dan teka-teki') },
  { id: 'communication', emoji: '💬', tint: 'amber', name: L('Talking', 'Bercakap'), desc: L('Words for everyday needs', 'Perkataan untuk keperluan harian') },
  { id: 'daily-living', emoji: '🪥', tint: 'coral', name: L('Daily Life', 'Kehidupan Harian'), desc: L('Routines at home', 'Rutin di rumah') },
  { id: 'social', emoji: '🤝', tint: 'teal', name: L('Friends', 'Kawan'), desc: L('Being kind to others', 'Berbuat baik kepada orang lain') }
];

/* ------------------------------------------------------------------ *
 * Interface text (English / Bahasa Melayu)
 * ------------------------------------------------------------------ */
const STR = {
  en: {
    skip: 'Skip to content', calm: 'Calm mode', settings: 'Settings', mySettings: 'My settings', language: 'Language',
    volume: 'Voice volume', textSize: 'Text size', sizeNormal: 'Normal', sizeBig: 'Big', sizeVeryBig: 'Very big',
    contrast: 'High contrast', eyebrow: "Today's learning",
    lead: "Choose an activity and let's play together.", choose: 'Choose an activity', tap: 'Tap a card to start',
    footer: 'PPDK Digital Learning Platform · Prototype',
    soundOn: 'Sound on', soundOff: 'Sound off', play: 'Play',
    online: 'Online', offline: 'Offline',
    star: 'star', stars: 'stars', point: 'point', points: 'points', done: 'Completed',
    progress: (d, n) => `${d} of ${n} activities completed`,
    friendsTitle: 'My animal friends', friendsSub: 'Finish an activity to meet a new friend', locked: 'Play to unlock',
    reset: 'Reset my progress', logout: 'Log out', logoutConfirm: 'Log out now?', logoutNo: 'Stay here', resetNo: 'Keep my stars', resetYes: 'Reset', resetConfirm: 'Reset all stars and points on this device?',
    morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening', friend: 'friend', owlLabel: 'PPDK Learn owl'
  },
  ms: {
    skip: 'Langkau ke kandungan', calm: 'Mod tenang', settings: 'Tetapan', mySettings: 'Tetapan saya', language: 'Bahasa',
    volume: 'Kelantangan suara', textSize: 'Saiz teks', sizeNormal: 'Biasa', sizeBig: 'Besar', sizeVeryBig: 'Sangat besar',
    contrast: 'Kontras tinggi', eyebrow: 'Pembelajaran hari ini',
    lead: 'Pilih satu aktiviti dan mari bermain bersama.', choose: 'Pilih satu aktiviti', tap: 'Ketik kad untuk mula',
    footer: 'Platform Pembelajaran Digital PPDK · Prototaip',
    soundOn: 'Bunyi hidup', soundOff: 'Bunyi mati', play: 'Main',
    online: 'Dalam talian', offline: 'Luar talian',
    star: 'bintang', stars: 'bintang', point: 'mata', points: 'mata', done: 'Selesai',
    progress: (d, n) => `${d} daripada ${n} aktiviti selesai`,
    friendsTitle: 'Kawan haiwan saya', friendsSub: 'Habiskan satu aktiviti untuk berjumpa kawan baru', locked: 'Main untuk buka',
    reset: 'Set semula kemajuan saya', logout: 'Log keluar', logoutConfirm: 'Log keluar sekarang?', logoutNo: 'Kekal di sini', resetNo: 'Simpan bintang saya', resetYes: 'Set semula', resetConfirm: 'Set semula semua bintang dan mata pada peranti ini?',
    morning: 'Selamat pagi', afternoon: 'Selamat petang', evening: 'Selamat malam', friend: 'kawan', owlLabel: 'Burung hantu PPDK Learn'
  }
};
let lang = 'en';
const t = (key) => (STR[lang] && STR[lang][key]) ?? STR.en[key];
const tx = (obj) => obj[lang] || obj.en;
const tf = (key, ...args) => t(key)(...args);

/* ------------------------------------------------------------------ *
 * Icons and mascot
 * ------------------------------------------------------------------ */
const ICONS = {
  volume: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  'volume-off': '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
  sliders: '<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4"/>',
  'arrow-right': '<path d="M5 12h14M12 5l7 7-7 7"/>',
  star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'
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
 * Home screen: one big link per activity group
 * ------------------------------------------------------------------ */
let soundOn = true;
const FB = window.PPDKFeedback || { play() {}, unlock() {} }; // feedback.js (same folder)

const starRow = (n) => `<span class="mini-stars" role="img" aria-label="${n} / 3 ${t('stars')}">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : 'off'}">\u2605</span>`).join('')}</span>`;
const art = window.PPDKArt || { cat: () => '', friend: () => '' };
const KIDS = window.PPDKChild || { load: () => ({ points: 0, done: {} }), save() {}, FRIENDS: {} };

function renderHome() {
  const progress = KIDS.load();
  const stars = Object.values(progress.done).reduce((a, b) => a + b, 0);
  const doneCount = CATEGORIES.filter((c) => progress.done[c.id]).length;
  $('points').textContent = progress.points || 0;
  $('stars').textContent = stars;
  $('starsWord').textContent = stars === 1 ? t('star') : t('stars');
  $('pointsWord').textContent = progress.points === 1 ? t('point') : t('points');
  $('progress').max = CATEGORIES.length;
  $('progress').value = doneCount;
  $('progressLabel').textContent = tf('progress', doneCount, CATEGORIES.length);

  $('menu').innerHTML = '';
  CATEGORIES.forEach((c) => {
    const got = progress.done[c.id] || 0;
    const link = document.createElement('a');
    link.className = `category t-${c.tint}`;
    link.href = `${ACTIVITY_PAGE}?category=${encodeURIComponent(c.id)}${teacher.activityQuery()}`;
    link.setAttribute('aria-label', `${tx(c.name)}. ${tx(c.desc)}.${got ? ' ' + t('done') + '.' : ''}`);
    link.innerHTML =
      `<span class="tile" aria-hidden="true">${art.cat(c.id) || c.emoji}</span>` +
      `<span class="name">${tx(c.name)}</span><span class="desc">${tx(c.desc)}</span>` +
      `<span class="card-foot">${starRow(got)}<span class="badge ${got ? 'done' : ''}">${got
        ? `<span class="ico" data-icon="check"></span>${t('done')}`
        : `${t('play')} <span class="ico" data-icon="arrow-right"></span>`}</span></span>`;
    $('menu').appendChild(link);
  });
  paintIcons($('menu'));

  $('friends').innerHTML = CATEGORIES.map((c) => {
    const f = KIDS.FRIENDS[c.id];
    if (!f) return '';
    const got = progress.done[c.id] || 0;
    return got
      ? `<div class="friend"><span class="f-art" aria-hidden="true">${art.friend(c.id)}</span><span class="f-name">${tx(f)}</span>${starRow(got)}</div>`
      : `<div class="friend locked" aria-label="${tx(f)}: ${t('locked')}"><span class="f-art" aria-hidden="true">${art.friend(c.id)}</span><span class="f-name">?</span><span class="f-note"><span class="ico" data-icon="lock"></span>${t('locked')}</span></div>`;
  }).join('');
  paintIcons($('friends'));
}
// Coming back from the activity page (also from the browser cache): show the newest stars.
addEventListener('pageshow', () => renderHome());
addEventListener('focus', () => renderHome());

// Log out: the same function the staff pages use (shared/account.js).
$('logoutBtn').addEventListener('click', () => {
  $('logoutDialog').returnValue = '';
  $('logoutDialog').showModal();
});
$('logoutDialog').addEventListener('close', async () => {
  if ($('logoutDialog').returnValue !== 'yes') return;
  const { logOut } = await import('../../shared/account.js');
  await logOut();
});
$('resetBtn').addEventListener('click', () => {
  $('resetDialog').returnValue = '';
  $('resetDialog').showModal();
});
$('resetDialog').addEventListener('close', () => {
  if ($('resetDialog').returnValue === 'yes') { KIDS.save({ points: 0, done: {} }); renderHome(); }
});
$('heroOwl').addEventListener('click', () => { FB.unlock(); owlReact($('heroOwl'), 'cheer'); FB.play('good'); });

/* ------------------------------------------------------------------ *
 * Header buttons and settings panel
 * ------------------------------------------------------------------ */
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

function toggleSettings(open) {
  $('settingsPanel').hidden = !open;
  $('settingsBtn').setAttribute('aria-expanded', open);
}
const toggleMenu = (open) => {
  $('tools').classList.toggle('open', open);
  $('menuBtn').setAttribute('aria-expanded', open);
};
$('menuBtn').addEventListener('click', () => {
  toggleSettings(false);
  toggleMenu(!$('tools').classList.contains('open'));
});
document.addEventListener('click', (e) => { if (!e.target.closest('.topbar-inner')) toggleMenu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('tools').classList.contains('open')) { toggleMenu(false); $('menuBtn').focus(); }
});
$('settingsBtn').addEventListener('click', () => {
  toggleSettings($('settingsPanel').hidden);
  toggleMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('settingsPanel').hidden) { toggleSettings(false); ($('menuBtn').offsetParent ? $('menuBtn') : $('settingsBtn')).focus(); }
});
document.addEventListener('click', (e) => {
  if (!$('settingsPanel').hidden && !e.target.closest('.topbar-inner')) toggleSettings(false);
});

/* ------------------------------------------------------------------ *
 * Sensory settings, remembered on this device.
 * Saved under "ppdk_sensory" so feedback.js and other pages can follow them.
 * ------------------------------------------------------------------ */
function applySettings() {
  document.documentElement.style.fontSize = $('textSize').value;
  document.documentElement.style.setProperty('--root-size', $('textSize').value);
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
  $('childName').textContent = name || t('friend'); // the name is saved by the login page (Member 1)
  paintSound();
  paintNet();
  renderHome();
}
$('lang').addEventListener('change', () => { lang = $('lang').value; applySettings(); applyLang(); });

/* Online / offline badge (saving and syncing are done by Member 5's offline modules) */
function paintNet() {
  const on = navigator.onLine;
  $('net').textContent = on ? t('online') : t('offline');
  $('net').classList.toggle('off', !on);
}
addEventListener('online', paintNet);
addEventListener('offline', paintNet);

/* ------------------------------------------------------------------ *
 * Usability evidence for the report: run window.ppdkAudit() in the console
 * or press "Run usability check" in the footer.
 * ------------------------------------------------------------------ */
window.ppdkAudit = () => {
  const sel = 'button, a[href], select, input, [tabindex]:not([tabindex="-1"])';
  const rows = [...document.querySelectorAll(sel)]
    .filter((el) => el.offsetParent !== null && !el.closest('[hidden]') && !el.classList.contains('skip'))
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { element: (el.id ? '#' + el.id : el.className ? '.' + String(el.className).split(' ')[0] : el.tagName.toLowerCase()), width: Math.round(r.width), height: Math.round(r.height) };
    });
  const small = rows.filter((r) => Math.min(r.width, r.height) < 44);
  const cards = rows.filter((r) => r.element === '.category');
  const summary = {
    targets: rows.length,
    smallestTarget: rows.length ? Math.min(...rows.map((r) => Math.min(r.width, r.height))) + 'px' : 'n/a',
    below44px: small.map((r) => r.element),
    activityCardSize: cards.length ? `${cards[0].width}x${cards[0].height}px` : 'n/a'
  };
  console.table(rows);
  console.log('Usability check', summary);
  return summary;
};
$('auditBtn').addEventListener('click', () => {
  const s = window.ppdkAudit();
  $('auditOut').hidden = false;
  $('auditOut').textContent =
    `Interactive targets: ${s.targets}\nSmallest target: ${s.smallestTarget} (guideline 44px)\nTargets below 44px: ${s.below44px.length ? s.below44px.join(', ') : 'none'}\nActivity card size: ${s.activityCardSize}`;
});

/* ------------------------------------------------------------------ *
 * Start
 * ------------------------------------------------------------------ */
$('heroOwl').innerHTML = OWL;
paintIcons();
applySettings();
applyLang();

offline.registerServiceWorker();
offline.startAutoSync();
window.ppdkStats = offline.getStats;