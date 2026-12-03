// Sample questions. Member 3's activity registry can replace this list later.
const activities = [
  { id: 'literacy', name: 'Literacy', icon: '📚', color: 'blue', question: 'What word matches this picture?', picture: '🍎', choices: ['Apple', 'Ball'], answer: 0, hint: 'It is a fruit you can eat.' },
  { id: 'numeracy', name: 'Numeracy', icon: '🔢', color: 'mint', question: 'Which number is shown?', picture: '3️⃣', choices: ['2', '3'], answer: 1, hint: 'Count one, two, three.' },
  { id: 'cognitive', name: 'Thinking', icon: '🧠', color: 'lav', question: 'What shape is this?', picture: '🔺', choices: ['Circle', 'Triangle'], answer: 1, hint: 'It has three sides.' },
  { id: 'communication', name: 'Talking', icon: '💬', color: 'yellow', question: 'What can you say when you need help?', picture: '🙋', choices: ['Goodbye', 'Help, please'], answer: 1, hint: 'Ask someone to help you.' },
  { id: 'daily-living', name: 'Daily Life', icon: '🪥', color: 'blue', question: 'What do you use to brush your teeth?', picture: '🦷', choices: ['Spoon', 'Toothbrush'], answer: 1, hint: 'It has bristles.' },
  { id: 'social', name: 'Friends', icon: '🤝', color: 'mint', question: 'How can you greet a friend?', picture: '😊', choices: ['Wave hello', 'Hide'], answer: 0, hint: 'Use your hand.' }
];

const $ = (id) => document.getElementById(id);
const completed = new Set(); // resets on refresh until saving is added
let soundOn = true;
let current = null;

function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  if (!soundOn) return;
  const message = new SpeechSynthesisUtterance(text);
  message.lang = 'en-US';
  message.rate = 0.85;
  speechSynthesis.speak(message);
}

function renderHome() {
  $('points').textContent = completed.size * 10;
  $('stars').textContent = completed.size;
  $('progress').value = completed.size;
  $('progressLabel').textContent = `${completed.size} of ${activities.length} activities completed`;
  $('menu').innerHTML = '';
  activities.forEach((a) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'category';
    button.innerHTML = `<span class="icon ${a.color}" aria-hidden="true">${a.icon}</span><strong>${a.name}</strong><small>${completed.has(a.id) ? '⭐ Completed' : 'Play →'}</small>`;
    button.addEventListener('click', () => openActivity(a));
    $('menu').appendChild(button);
  });
}

function openActivity(a) {
  current = a;
  $('home').hidden = true;
  $('activity').hidden = false;
  $('question').textContent = a.question;
  $('picture').textContent = a.picture;
  $('hint').textContent = a.hint;
  $('hint').hidden = true;
  $('feedback').textContent = '';
  $('choices').innerHTML = '';
  a.choices.forEach((label, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'choice';
    button.textContent = label;
    button.addEventListener('click', () => checkAnswer(button, index));
    $('choices').appendChild(button);
  });
  $('question').focus();
  speak(a.question);
}

function checkAnswer(button, index) {
  const start = performance.now();
  const correct = index === current.answer;
  button.classList.add(correct ? 'correct' : 'incorrect');
  const text = correct ? 'Great job!' : 'Try again';
  $('feedback').textContent = (correct ? '⭐ ' : '🙂 ') + text;
  if (correct) {
    completed.add(current.id);
    document.querySelectorAll('.choice').forEach((b) => (b.disabled = true));
  }
  speak(text);
  requestAnimationFrame(() => console.log(`Feedback time: ${(performance.now() - start).toFixed(1)} ms`));
}

$('homeBtn').addEventListener('click', () => {
  $('activity').hidden = true;
  $('home').hidden = false;
  renderHome();
  speak('Home');
});
$('listenBtn').addEventListener('click', () => speak(current.question));
$('hintBtn').addEventListener('click', () => ($('hint').hidden = !$('hint').hidden));
$('soundBtn').addEventListener('click', () => {
  soundOn = !soundOn;
  $('soundBtn').textContent = soundOn ? '🔊 Sound on' : '🔇 Sound off';
  $('soundBtn').setAttribute('aria-pressed', soundOn);
  if (!soundOn && 'speechSynthesis' in window) speechSynthesis.cancel();
});
$('calmBtn').addEventListener('click', () => {
  $('calmBtn').setAttribute('aria-pressed', document.body.classList.toggle('calm'));
});

renderHome();