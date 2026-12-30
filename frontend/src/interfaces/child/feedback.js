/*
 * PPDK child feedback: sound effects, confetti and speech (Member 2, child interface).
 *
 * Member 3: add this to your activity page
 *   <script src="../interfaces/child/feedback.js"></script>
 * then call:
 *   PPDKFeedback.correct(buttonElement)  right answer: happy sound and confetti on that button
 *   PPDKFeedback.wrong()                 wrong answer: soft "try again" sound
 *   PPDKFeedback.complete()              activity finished: fanfare and confetti
 *   PPDKFeedback.speak('text')           read a text aloud
 *
 * It follows the child's settings (sound on/off, volume, calm mode, language) that the
 * child page saves in localStorage under "ppdk_sensory", so the child gets the same
 * behaviour on every page. When the page loads it also applies the saved calm mode,
 * high contrast and text size (adds the classes "calm" / "contrast" to <body> and sets
 * the font size), so the page matches the child page. Nothing else on the page changes.
 */
(function (root) {
  'use strict';

  function settings() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem('ppdk_sensory')) || {}; } catch (e) { /* use defaults */ }
    return {
      volume: s.volume === undefined ? 1 : Number(s.volume),
      sound: s.sound !== false,
      calm: !!s.calm,
      lang: s.lang === 'ms' ? 'ms' : 'en'
    };
  }
  function quiet() { var s = settings(); return !s.sound || s.volume === 0; }
  function motionOff() {
    return settings().calm || (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* ---------- Sound effects (Web Audio: instant, no network) ---------- */
  var ctx = null;
  function audio() {
    if (!ctx) {
      var Ctx = root.AudioContext || root.webkitAudioContext;
      if (Ctx) ctx = new Ctx();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, at, dur, type, level) {
    var c = audio();
    if (!c) return;
    var o = c.createOscillator();
    var g = c.createGain();
    var t0 = c.currentTime + at;
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(level * settings().volume, 0.0002), t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }
    // Set up audio when the page loads, so the first tap does not wait for it.
    if (!quiet()) { try { audio(); } catch (e) { /* audio unavailable */ } }
  var SFX = {
    tap: function () { tone(660, 0, 0.07, 'triangle', 0.12); },
    good: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.085, 0.2, 'sine', 0.22); }); },
    retry: function () { tone(392, 0, 0.16, 'sine', 0.16); tone(349, 0.15, 0.24, 'sine', 0.16); },
    win: function () { [523, 659, 784, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.11, 0.28, 'triangle', 0.2); }); }
  };
  function play(name) {
    if (quiet() || !SFX[name]) return;
    try { SFX[name](); } catch (e) { /* audio unavailable */ }
  }

  /* ---------- Confetti ---------- */
  var COLORS = ['#e8452f', '#ffd23f', '#2fc7a0', '#1fa3d9', '#b983ff', '#ff9f43', '#ff7aa2'];
  var canvas = null;
  var g2d = null;
  var bits = [];
  var raf = 0;
  function ensureCanvas() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:60;pointer-events:none';
    document.body.appendChild(canvas);
    g2d = canvas.getContext('2d');
  }
  function burst(x, y, count) {
    if (motionOff()) return;
    ensureCanvas();
    canvas.width = root.innerWidth;
    canvas.height = root.innerHeight;
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var s = 5 + Math.random() * 9;
      bits.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 6, r: 5 + Math.random() * 6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: COLORS[i % COLORS.length], life: 1 });
    }
    if (!raf) raf = root.requestAnimationFrame(tick);
  }
  function tick() {
    g2d.clearRect(0, 0, canvas.width, canvas.height);
    bits = bits.filter(function (b) { return b.life > 0 && b.y < canvas.height + 20; });
    bits.forEach(function (b) {
      b.vy += 0.38; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.rot += b.vr; b.life -= 0.009;
      g2d.save();
      g2d.translate(b.x, b.y);
      g2d.rotate(b.rot);
      g2d.globalAlpha = Math.max(b.life, 0);
      g2d.fillStyle = b.c;
      g2d.fillRect(-b.r / 2, -b.r / 2, b.r, b.r * 0.6);
      g2d.restore();
    });
    raf = bits.length ? root.requestAnimationFrame(tick) : 0;
    if (!bits.length) g2d.clearRect(0, 0, canvas.width, canvas.height);
  }

  /* ---------- Speech ---------- */
  function speak(text) {
    if (!('speechSynthesis' in root) || quiet()) return;
    var s = settings();
    root.speechSynthesis.cancel();
    var message = new root.SpeechSynthesisUtterance(text);
    message.lang = s.lang === 'ms' ? 'ms-MY' : 'en-US';
    message.rate = 0.85;
    message.volume = s.volume;
    root.speechSynthesis.speak(message);
  }

  /* ---------- Child's display settings on this page ---------- */
  function applySettings() {
    var raw = {};
    try { raw = JSON.parse(localStorage.getItem('ppdk_sensory')) || {}; } catch (e) { /* use defaults */ }
    document.body.classList.toggle('calm', !!raw.calm);
    document.body.classList.toggle('contrast', !!raw.contrast);
    if (raw.textSize) document.documentElement.style.fontSize = raw.textSize;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applySettings);
  else applySettings();

  /* ---------- Public API ---------- */
  function centerOf(el) {
    if (el && el.getBoundingClientRect) {
      var r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return { x: root.innerWidth / 2, y: root.innerHeight * 0.4 };
  }
  root.PPDKFeedback = {
    unlock: audio,
    applySettings: applySettings,
    play: play,
    speak: speak,
    correct: function (el) { var p = centerOf(el); play('good'); burst(p.x, p.y, 50); },
    wrong: function () { play('retry'); },
    complete: function () {
      play('win');
      burst(root.innerWidth / 2, root.innerHeight * 0.35, 140);
      setTimeout(function () { burst(root.innerWidth * 0.25, root.innerHeight * 0.4, 60); }, 250);
      setTimeout(function () { burst(root.innerWidth * 0.75, root.innerHeight * 0.4, 60); }, 450);
    }
  };
})(window);