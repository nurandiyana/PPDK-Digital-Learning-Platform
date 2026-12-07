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

// Sample questions. Member 3's activity registry can replace this list later.
const activities = [
  { id: 'literacy', name: 'Literacy', desc: 'Letters and words', icon: 'book', tint: 'blue', question: 'What word matches this picture?', picture: '🍎', choices: ['Apple', 'Ball'], answer: 0, hint: 'It is a fruit you can eat.' },
  { id: 'numeracy', name: 'Numeracy', desc: 'Counting and numbers', icon: 'hash', tint: 'mint', question: 'Which number is shown?', picture: '3️⃣', choices: ['2', '3'], answer: 1, hint: 'Count one, two, three.' },
  { id: 'cognitive', name: 'Thinking', desc: 'Shapes and puzzles', icon: 'shapes', tint: 'violet', question: 'What shape is this?', picture: '🔺', choices: ['Circle', 'Triangle'], answer: 1, hint: 'It has three sides.' },
  { id: 'communication', name: 'Talking', desc: 'Words for everyday needs', icon: 'chat', tint: 'amber', question: 'What can you say when you need help?', picture: '🙋', choices: ['Goodbye', 'Help, please'], answer: 1, hint: 'Ask someone to help you.' },
  { id: 'daily-living', name: 'Daily Life', desc: 'Routines at home', icon: 'home', tint: 'coral', question: 'What do you use to brush your teeth?', picture: '🦷', choices: ['Spoon', 'Toothbrush'], answer: 1, hint: 'It has bristles.' },
  { id: 'social', name: 'Friends', desc: 'Being kind to others', icon: 'users', tint: 'teal', question: 'How can you greet a friend?', picture: '😊', choices: ['Wave hello', 'Hide'], answer: 0, hint: 'Use your hand.' }
];

// Simple line icons (24x24)
const ICONS = {
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  shapes: '<path d="M8 3 13 11H3z"/><rect x="13" y="13" width="8" height="8" rx="1.5"/><circle cx="7" cy="17" r="4"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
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

const completed = new Set(); // resets on refresh until saving is added
let soundOn = true;
let current = null;
let attempts = 0;

function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  if (!soundOn) return;
  const message = new SpeechSynthesisUtterance(text);
  message.lang = 'en-US';
  message.rate = 0.85;
  message.volume = Number($('volume').value);
  speechSynthesis.speak(message);
}

function renderHome() {
  $('points').textContent = completed.size * 10;
  $('stars').textContent = completed.size;
  $('starsWord').textContent = completed.size === 1 ? 'star' : 'stars';
  $('pointsWord').textContent = completed.size * 10 === 1 ? 'point' : 'points';
  $('progress').max = activities.length;
  $('progress').value = completed.size;
  $('progressLabel').textContent = `${completed.size} of ${activities.length} activities completed`;
  $('menu').innerHTML = '';
  activities.forEach((a) => {
    const done = completed.has(a.id);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `category t-${a.tint}`;
    button.innerHTML =
      `<span class="tile"><span class="ico" data-icon="${a.icon}"></span></span>` +
      `<span class="name">${a.name}</span><span class="desc">${a.desc}</span>` +
      `<span class="badge ${done ? 'done' : ''}">${done
        ? '<span class="ico" data-icon="check"></span>Completed'
        : 'Play <span class="ico" data-icon="arrow-right"></span>'}</span>`;
    button.addEventListener('click', () => openActivity(a));
    $('menu').appendChild(button);
  });
  paintIcons($('menu'));
}

function goHome() {
  $('activity').hidden = true;
  $('home').hidden = false;
  renderHome();
  window.scrollTo(0, 0);
  speak('Home');
}

function openActivity(a) {
  current = a;
  attempts = 0;
  $('home').hidden = true;
  $('activity').hidden = false;
  $('activity').className = `t-${a.tint}`;
  $('activityTag').textContent = a.name;
  $('question').textContent = a.question;
  $('picture').textContent = a.picture;
  $('hint').textContent = a.hint;
  $('hint').hidden = true;
  $('hintBtn').setAttribute('aria-expanded', 'false');
  $('hintLabel').textContent = 'Show hint';
  $('feedback').textContent = '';
  $('feedback').className = '';
  $('nextBtn').hidden = true;
  $('choices').innerHTML = '';
  a.choices.forEach((label, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'choice';
    const letter = document.createElement('span');
    letter.className = 'letter';
    letter.textContent = String.fromCharCode(65 + index);
    const text = document.createElement('span');
    text.textContent = label;
    button.append(letter, text);
    button.addEventListener('pointerdown', (e) => checkAnswer(e, button, index));
    button.addEventListener('click', (e) => { if (e.detail === 0) checkAnswer(e, button, index); });
    $('choices').appendChild(button);
  });
  window.scrollTo(0, 0);
  $('question').focus();
  speak(a.question);
}

function checkAnswer(event, button, index) {
  if (button.disabled) return;
  attempts++;
  const correct = index === current.answer;
  button.classList.add(correct ? 'correct' : 'incorrect');
  const text = correct ? 'Great job!' : 'Try again';
  $('feedback').className = correct ? 'good' : 'retry';
  $('feedback').innerHTML = `<span class="ico" data-icon="${correct ? 'star' : 'smile'}"></span>${text}`;
  paintIcons($('feedback'));
  offline.measureFeedback(event);
  if (correct) {
    completed.add(current.id);
    document.querySelectorAll('.choice').forEach((b) => (b.disabled = true));
    $('nextBtn').hidden = false;
    celebrate();
    offline.addResult({ studentId: 's1', activityId: current.id, correct: true, attempts, points: 10 })
      .catch((err) => console.error('Could not save result', err));
  }
  speak(text);
}

function celebrate() {
  if (document.body.classList.contains('calm')) return;
  $('celebrate').hidden = false;
  setTimeout(() => ($('celebrate').hidden = true), 1500);
}

// Buttons
$('homeBtn').addEventListener('click', goHome);
$('nextBtn').addEventListener('click', () => {
  const i = activities.indexOf(current);
  const order = [...activities.slice(i + 1), ...activities.slice(0, i)];
  const next = order.find((a) => !completed.has(a.id));
  if (next) openActivity(next); else goHome();
});
$('listenBtn').addEventListener('click', () => speak(current.question));
$('hintBtn').addEventListener('click', () => {
  const show = $('hint').hidden;
  $('hint').hidden = !show;
  $('hintBtn').setAttribute('aria-expanded', show);
  $('hintLabel').textContent = show ? 'Hide hint' : 'Show hint';
});

function paintSound() {
  $('soundIcon').dataset.icon = soundOn ? 'volume' : 'volume-off';
  paintIcons($('soundBtn'));
  $('soundLabel').textContent = soundOn ? 'Sound on' : 'Sound off';
  $('soundBtn').setAttribute('aria-pressed', soundOn);
}
$('soundBtn').addEventListener('click', () => {
  soundOn = !soundOn;
  paintSound();
  if (!soundOn && 'speechSynthesis' in window) speechSynthesis.cancel();
});
$('calmBtn').addEventListener('click', () => {
  $('calmBtn').setAttribute('aria-pressed', document.body.classList.toggle('calm'));
});

// Settings panel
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

// Sensory settings, remembered on this device
function applySettings() {
  document.documentElement.style.fontSize = $('textSize').value;
  document.body.classList.toggle('contrast', $('contrast').checked);
  try {
    localStorage.setItem('ppdk_sensory', JSON.stringify({
      volume: $('volume').value, textSize: $('textSize').value, contrast: $('contrast').checked
    }));
  } catch (e) { /* storage unavailable */ }
}
try {
  const saved = JSON.parse(localStorage.getItem('ppdk_sensory'));
  if (saved) {
    $('volume').value = saved.volume;
    $('textSize').value = saved.textSize;
    $('contrast').checked = saved.contrast;
  }
} catch (e) { /* use defaults */ }
['volume', 'textSize', 'contrast'].forEach((id) => $(id).addEventListener('change', applySettings));

// Greeting. The name is saved by the login page (Member 1); shows "friend" if there is none.
const hour = new Date().getHours();
$('greetWord').textContent = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
try {
  $('childName').textContent = sessionStorage.getItem('childName') || 'friend';
} catch (e) { /* storage unavailable */ }

paintIcons();
paintSound();
applySettings();
renderHome();

offline.registerServiceWorker();
offline.startAutoSync();
window.ppdkStats = offline.getStats;