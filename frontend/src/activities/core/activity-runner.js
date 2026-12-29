/*
 * ActivityRunner: runs one activity session in a container element.
 * Member 2 (child interface) calls PPDKRunner.start(...) and styles the ppdk-* classes.
 *
 * Flow (matches the Process View): show question -> child answers -> evaluate ->
 *   right: praise, next question
 *   wrong (1st try): encouraging feedback, one more try
 *   wrong (2nd try): show the right answer, then next question (0 points for it)
 * -> summary with points, then onComplete(result).
 *
 * Points (same rules on the server): 10 right first time, 5 right on the second try,
 * 0 if missed, +2 per right answer for each level above 1, +10 if every question is right.
 */
(function (root) {
  'use strict';
  var Activities = root.PPDKActivities;
  var Reward = root.PPDKReward;

  var BADGE_NAMES = {
    'perfect-star': '\uD83C\uDF1F New badge: Perfect Star!',
    'never-give-up': '\uD83C\uDFC5 New badge: Never Give Up!'
  };

  // True when a label is only pictures (emoji) with no letters or numbers, e.g. '🍎' but not 'A' or '🥛 Cup'.
  function isPictureOnly(label) {
    return /\S/.test(label) && !/[A-Za-z0-9]/.test(label) && label.length <= 12;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function uuid() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    return 'r-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  // The child's sound settings, saved by the child page under "ppdk_sensory" (same rule as feedback.js).
  function soundSettings() {
    var s = {};
    try { s = JSON.parse(root.localStorage.getItem('ppdk_sensory')) || {}; } catch (e) { /* use defaults */ }
    var volume = s.volume === undefined ? 1 : Number(s.volume);
    return { on: s.sound !== false && volume > 0, volume: volume };
  }

  function speak(text) {
    try {
      var sound = soundSettings();
      if (root.speechSynthesis && text) {
        root.speechSynthesis.cancel();
        if (!sound.on) return;
        var message = new root.SpeechSynthesisUtterance(text);
        message.volume = sound.volume;
        root.speechSynthesis.speak(message);
      }
    } catch (e) { /* audio is optional */ }
  }

  /*
   * options: { studentId, level, maxTries, onFeedback(evt), onComplete(result), onExit() }
   *   maxTries   tries per question before the answer is shown (default 2)
   *   onFeedback hook for Member 2's sounds and animations:
   *              evt = { correct, revealed, activityId, level, question, button }
   * Returns { destroy() }.
   */
  function start(container, activityId, options) {
    options = options || {};
    var activity = Activities.get(activityId);
    if (!activity) throw new Error('Unknown activity: ' + activityId);

    var level = Math.min(Math.max(Number(options.level) || 1, 1), activity.levels);
    var maxTries = Math.max(1, Number(options.maxTries) || 2);
    var questions = activity.getQuestions(level);
    var stats = questions.map(function () { return { attempts: 0, firstTry: false, solved: false }; });
    var startedAt = new Date();
    var t0 = performance.now();
    var index = 0;
    var locked = false;
    var finished = false;
    var timer = null;
    var maxLatency = 0;
    var feedbackBox;
    var buttons = [];

    function setFeedback(text, kind) {
      feedbackBox.textContent = text;
      feedbackBox.className = 'ppdk-feedback ppdk-feedback--' + kind;
    }

    function next(delay) {
      timer = setTimeout(function () {
        index += 1;
        if (index >= questions.length) end(); else render();
      }, delay);
    }

    function render() {
      container.innerHTML = '';
      var q = questions[index];
      var wrap = el('section', 'ppdk-activity');
      wrap.setAttribute('aria-live', 'polite');
      wrap.appendChild(el('p', 'ppdk-progress', 'Question ' + (index + 1) + ' of ' + questions.length));
      wrap.appendChild(el('h2', 'ppdk-prompt', q.prompt));
      if (q.visual) wrap.appendChild(el('div', 'ppdk-visual', q.visual));
      var grid = el('div', 'ppdk-options');
      buttons = [];
      q.options.forEach(function (option) {
        var button = el('button', 'ppdk-option', option.label);
        if (isPictureOnly(option.label)) button.classList.add('ppdk-option--picture');
        button.type = 'button';
        button.setAttribute('data-option-id', option.id);
        button.addEventListener('click', function (evt) { choose(button, option, evt); });
        buttons.push(button);
        grid.appendChild(button);
      });
      wrap.appendChild(grid);
      feedbackBox = el('p', 'ppdk-feedback');
      wrap.appendChild(feedbackBox);
      var finish = el('button', 'ppdk-finish', 'Finish');
      finish.type = 'button';
      finish.addEventListener('click', function () { end(); });
      wrap.appendChild(finish);
      container.appendChild(wrap);
      speak(q.speech || q.prompt);
      locked = false;
    }

    function choose(button, option, evt) {
      if (locked || finished) return;
      var q = questions[index];
      var s = stats[index];
      s.attempts += 1;
      var correct = activity.checkAnswer(q, option.id) === true;
      var revealed = false;

      if (correct) {
        s.solved = true;
        s.firstTry = s.attempts === 1;
        locked = true;
        button.classList.add('is-correct');
        setFeedback('Well done! \u2B50', 'correct');
      } else {
        button.classList.add('is-wrong');
        button.disabled = true;
        if (s.attempts < maxTries) {
          setFeedback('Nice try! Try once more.', 'retry');
        } else {
          // Out of tries: show the right answer, then move on.
          revealed = true;
          locked = true;
          var answer = q.options.filter(function (o) { return o.id === q.answerId; })[0];
          buttons.forEach(function (b) {
            if (b.getAttribute('data-option-id') === q.answerId) b.classList.add('is-correct', 'is-revealed');
            else b.disabled = true;
          });
          setFeedback('The answer is ' + answer.label + '. Let\u2019s try the next one!', 'reveal');
          speak('The answer is ' + answer.label);
        }
      }

      // Feedback is applied synchronously above. Measure how long it took after the tap.
      var latency = performance.now() - (evt && evt.timeStamp ? evt.timeStamp : performance.now());
      if (isFinite(latency) && latency >= 0) maxLatency = Math.max(maxLatency, Math.round(latency * 10) / 10);
      if (typeof options.onFeedback === 'function') {
        options.onFeedback({ correct: correct, revealed: revealed, activityId: activityId, level: level, question: q, button: button, event: evt });
      }

      if (correct) next(1000);
      else if (revealed) next(2500);
    }

    function buildResult() {
      var solved = stats.filter(function (s) { return s.solved; }).length;
      var firstTry = stats.filter(function (s) { return s.firstTry; }).length;
      var attempts = stats.reduce(function (sum, s) { return sum + s.attempts; }, 0);
      var reward = Reward.calculate({ totalQuestions: questions.length, solved: solved, firstTryCorrect: firstTry, level: level });
      return {
        clientResultId: uuid(),
        studentId: options.studentId || 'unknown',
        activityId: activityId,
        category: activity.category,
        level: level,
        totalQuestions: questions.length,
        solved: solved,
        firstTryCorrect: firstTry,
        attempts: attempts,
        completed: solved === questions.length,
        points: reward.points,
        badges: reward.badges,
        durationMs: Math.round(performance.now() - t0),
        maxFeedbackLatencyMs: maxLatency,
        startedAt: startedAt.toISOString(),
        finishedAt: new Date().toISOString()
      };
    }

    function end() {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      var reachedEnd = index >= questions.length;
      var result = buildResult();
      var heading = reachedEnd ? 'All done! Great job!' : 'Good effort!';
      container.innerHTML = '';
      var wrap = el('section', 'ppdk-summary');
      wrap.appendChild(el('h2', 'ppdk-prompt', heading));
      wrap.appendChild(el('div', 'ppdk-visual', '\u2B50 ' + result.points));
      wrap.appendChild(el('p', 'ppdk-feedback ppdk-feedback--correct', 'You earned ' + result.points + ' points'));
      wrap.appendChild(el('p', 'ppdk-score', 'You got ' + result.solved + ' out of ' + result.totalQuestions + ' right'));
      result.badges.forEach(function (id) {
        wrap.appendChild(el('p', 'ppdk-badges', BADGE_NAMES[id] || id));
      });
      var again = el('button', 'ppdk-option', 'Play again');
      again.type = 'button';
      again.addEventListener('click', function () { start(container, activityId, options); });
      wrap.appendChild(again);
      if (typeof options.onExit === 'function') {
        var back = el('button', 'ppdk-finish', 'Back');
        back.type = 'button';
        back.addEventListener('click', options.onExit);
        wrap.appendChild(back);
      }
      container.appendChild(wrap);
      speak(heading);
      if (typeof options.onComplete === 'function') options.onComplete(result);
    }

    render();
    return { destroy: function () { finished = true; clearTimeout(timer); container.innerHTML = ''; } };
  }

  // JSON headers plus the login token (Member 1), when there is one.
  function authHeaders() {
    var headers = { 'Content-Type': 'application/json' };
    var token = null;
    try { token = root.localStorage.getItem('ppdk_token'); } catch (e) { /* storage blocked */ }
    if (token) headers.Authorization = 'Bearer ' + token;
    return headers;
  }

  // Sends a finished result to the server.
  function postResult(result, endpoint) {
    return fetch(endpoint || '/api/learning/results', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(result)
    }).then(function (res) {
      if (!res.ok) throw new Error('Server rejected the result (' + res.status + ')');
      return res.json();
    });
  }

  root.PPDKRunner = { start: start, postResult: postResult };
})(typeof window !== 'undefined' ? window : globalThis);