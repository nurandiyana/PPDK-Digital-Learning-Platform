/*
 * PPDK child rewards: stars, points and animal stickers (Member 2).
 *
 * Member 3: load this AFTER art.js on the activity page, then call it once when a round ends:
 *   <script src="../interfaces/child/art.js"></script>
 *   <script src="../interfaces/child/rewards-ui.js"></script>
 *   ...
 *   onComplete: function (result) { PPDKChild.record(result); ... }
 *
 * record(result) uses result.category, solved, totalQuestions, firstTryCorrect, completed and
 * points (the object PPDKRunner already builds). It saves the child's stars and points on this
 * device under "ppdk_progress" (the child home page reads the same key) and shows a pop-up with
 * the animal sticker the child just won. Nothing here talks to the server.
 */
(function (root) {
  'use strict';
  var KEY = 'ppdk_progress';
  function L(en, ms) { return { en: en, ms: ms }; }

  // One animal sticker per category, unlocked with the first star in that category.
  var FRIENDS = {
    literacy: L('Splash the Dolphin', 'Splash si Lumba-lumba'),
    numeracy: L('Bubbles the Fish', 'Buih si Ikan'),
    cognitive: L('Tilly the Turtle', 'Tilly si Penyu'),
    communication: L('Ollie the Octopus', 'Ollie si Gurita'),
    'daily-living': L('Wally the Whale', 'Wally si Paus'),
    social: L('Cleo the Crab', 'Cleo si Ketam')
  };
  var TEXT = {
    en: { title: 'You did it!', newFriend: function (n) { return 'You met ' + n + '!'; }, again: function (n) { return n + ' is happy to see you again!'; },
      stars: function (n) { return n + (n === 1 ? ' star' : ' stars'); }, points: function (p) { return '+' + p + ' points'; }, ok: 'Great!', dialog: 'Your new sticker' },
    ms: { title: 'Hebat sekali!', newFriend: function (n) { return 'Kamu berjumpa ' + n + '!'; }, again: function (n) { return n + ' gembira jumpa kamu lagi!'; },
      stars: function (n) { return n + ' bintang'; }, points: function (p) { return '+' + p + ' mata'; }, ok: 'Hebat!', dialog: 'Pelekat baharu kamu' }
  };

  function settings() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem('ppdk_sensory')) || {}; } catch (e) { /* defaults */ }
    return s;
  }
  function lang() { return settings().lang === 'ms' ? 'ms' : 'en'; }
  function load() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && saved.done) return saved;
    } catch (e) { /* start fresh */ }
    return { points: 0, done: {} };
  }
  function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* storage unavailable */ } }

  // 0 to 3 stars from a finished round (the shape PPDKRunner builds)
  function starsFor(r) {
    if (!r || !r.solved) return 0;
    if (!r.completed) return 1;
    var ratio = r.firstTryCorrect / Math.max(r.totalQuestions, 1);
    return ratio >= 0.75 ? 3 : ratio >= 0.4 ? 2 : 1;
  }

  function injectStyle() {
    if (document.getElementById('ppdk-sticker-style')) return;
    var st = document.createElement('style');
    st.id = 'ppdk-sticker-style';
    st.textContent =
      '.ppdk-pop{position:fixed;inset:0;z-index:80;display:grid;place-items:center;padding:1rem;background:rgba(8,47,87,.72);}' +
      '.ppdk-pop-card{box-sizing:border-box;width:min(26rem,100%);max-height:100%;overflow:auto;padding:1.4rem 1.4rem 1.6rem;text-align:center;color:#082f57;background:#fff;border:4px solid #ffd23f;border-radius:2rem;box-shadow:0 20px 50px rgba(0,0,0,.35);font-family:Nunito,"Segoe UI",system-ui,sans-serif;}' +
      '.ppdk-pop h2{margin:0;font-family:Fredoka,Nunito,system-ui,sans-serif;font-size:2rem;line-height:1.15;}' +
      '.ppdk-pop-art{width:min(12rem,52vw);aspect-ratio:1;margin:.6rem auto;padding:.6rem;background:radial-gradient(circle at 30% 25%,#fff,#dcebff 78%);border-radius:50%;box-shadow:0 0 0 5px #dcebff;}' +
      '.ppdk-pop-art svg{width:100%;height:100%;display:block;}' +
      '.ppdk-pop-stars{margin:.2rem 0;font-size:2.2rem;line-height:1;letter-spacing:.2rem;color:#e3dac6;}' +
      '.ppdk-pop-stars .on{color:#ffb703;text-shadow:0 2px 0 #c98200;}' +
      '.ppdk-pop p{margin:.3rem 0;font-weight:800;font-size:1.15rem;}' +
      '.ppdk-pop button{min-width:10rem;min-height:4rem;margin-top:.8rem;padding:.5rem 2rem;font:700 1.35rem Fredoka,Nunito,system-ui,sans-serif;color:#fff;background:#e8452f;border:0;border-radius:999px;box-shadow:0 6px 0 #a82f1d;cursor:pointer;touch-action:manipulation;}' +
      '.ppdk-pop button:active{transform:translateY(5px);box-shadow:0 1px 0 #a82f1d;}' +
      '.ppdk-pop button:focus-visible{outline:.25rem solid #082f57;outline-offset:.25rem;}' +
      '@keyframes ppdkPop{0%{transform:scale(.6);opacity:0}70%{transform:scale(1.06)}100%{transform:scale(1);opacity:1}}' +
      '.ppdk-pop-card{animation:ppdkPop .5s cubic-bezier(.3,1.5,.5,1);}' +
      'body.calm .ppdk-pop-card,.ppdk-calm .ppdk-pop-card{animation:none;}' +
      '@media (prefers-reduced-motion:reduce){.ppdk-pop-card{animation:none;}}' +
      'body.calm .ppdk-pop{background:rgba(38,54,60,.8);}' +
      'body.contrast .ppdk-pop-card{border-color:#000;}body.contrast .ppdk-pop button{background:#0033a0;box-shadow:0 6px 0 #000;}';
    document.head.appendChild(st);
  }

  function popup(info) {
    injectStyle();
    var t = TEXT[lang()];
    var name = FRIENDS[info.category] ? FRIENDS[info.category][lang()] : '';
    var prev = document.activeElement;
    var wrap = document.createElement('div');
    wrap.className = 'ppdk-pop';
    var stars = '';
    for (var i = 1; i <= 3; i++) stars += '<span class="' + (i <= info.stars ? 'on' : '') + '">\u2605</span>';
    wrap.innerHTML =
      '<div class="ppdk-pop-card" role="dialog" aria-modal="true" aria-label="' + t.dialog + '">' +
      '<h2>' + t.title + '</h2>' +
      '<div class="ppdk-pop-art">' + (root.PPDKArt ? root.PPDKArt.friend(info.category) : '') + '</div>' +
      '<p>' + (info.isNew ? t.newFriend(name) : t.again(name)) + '</p>' +
      '<div class="ppdk-pop-stars" role="img" aria-label="' + t.stars(info.stars) + '">' + stars + '</div>' +
      '<p>' + t.points(info.points) + '</p>' +
      '<button type="button">' + t.ok + '</button></div>';
    var btn = wrap.querySelector('button');
    function close() { wrap.remove(); document.removeEventListener('keydown', onKey); if (prev && prev.focus) prev.focus(); }
    function onKey(e) { if (e.key === 'Escape') close(); else if (e.key === 'Tab') { e.preventDefault(); btn.focus(); } }
    btn.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    btn.focus();
    try {
      var speakFn = root.PPDKFeedback && root.PPDKFeedback.speak;
      if (speakFn) speakFn(t.title + ' ' + (info.isNew ? t.newFriend(name) : t.again(name)));
    } catch (e) { /* speech is optional */ }
  }

  // Save a finished round and show the sticker. Returns what was saved.
  function record(result, opts) {
    var category = result && result.category;
    var stars = starsFor(result);
    var p = load();
    var info = { category: category, stars: stars, points: (result && result.points) || 0, isNew: false };
    if (category && stars > 0) {
      info.isNew = !p.done[category];
      p.done[category] = Math.max(p.done[category] || 0, stars);
    }
    p.points = (p.points || 0) + info.points;
    save(p);
    if (stars > 0 && FRIENDS[category] && opts && opts.popup) popup(info); // the sticker pop-up is off unless asked for
    return info;
  }

  root.PPDKChild = { KEY: KEY, FRIENDS: FRIENDS, load: load, save: save, record: record, starsFor: starsFor, popup: popup,
    reset: function () { save({ points: 0, done: {} }); } };
})(window);