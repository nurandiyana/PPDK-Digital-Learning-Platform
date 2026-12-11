/*
 * ActivityRunner: runs one activity session in a container element.
 * Member 2 (child interface) calls PPDKRunner.start(...) and styles the ppdk-* classes.
 *
 * Flow (matches the Process View): show question -> child answers -> evaluate ->
 * wrong: encouraging feedback and retry (or finish) | right: praise, next question ->
 * summary with points, then onComplete(result).
 */
(function (root) {
  'use strict';
  var Activities = root.PPDKActivities;
  var Reward = root.PPDKReward;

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

  function speak(text) {
    try {
      if (root.speechSynthesis && text) {
        root.speechSynthesis.cancel();
        root.speechSynthesis.speak(new root.SpeechSynthesisUtterance(text));
      }
    } catch (e) { /* audio is optional */ }
  }

  /*
   * options: { studentId, level, onFeedback(evt), onComplete(result), onExit() }
   * onFeedback is the hook for Member 2's sounds and animations: evt = { correct, activityId, level, question }
   * Returns { destroy() }.
   */
  function start(container, activityId, options) {
    options = options || {};
    var activity = Activities.get(activityId);
    if (!activity) throw new Error('Unknown activity: ' + activityId);

    var level = Math.min(Math.max(Number(options.level) || 1, 1), activity.levels);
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

    function setFeedback(text, kind) {
      feedbackBox.textContent = text;
      feedbackBox.className = 'ppdk-feedback ppdk-feedback--' + kind;
    }

    function render() {
      container.innerHTML = '';
      var q = questions[index];
      var wrap = el('section', 'ppdk-activity');
      wrap.setAttribute('aria-live', 'polite');
      wrap.appendChild(el('p', 'ppdk-progress', 'Question ' + (index + 1) + ' of ' + questions.length));
      var prompt = el('h2', 'ppdk-prompt', q.prompt);
      wrap.appendChild(prompt);
      if (q.visual) wrap.appendChild(el('div', 'ppdk-visual', q.visual));
      var grid = el('div', 'ppdk-options');
      q.options.forEach(function (option) {
        var button = el('button', 'ppdk-option', option.label);
        button.type = 'button';
        button.addEventListener('click', function (evt) { choose(button, option, evt); });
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
      if (correct) {
        s.solved = true;
        s.firstTry = s.attempts === 1;
        locked = true;
        button.classList.add('is-correct');
        setFeedback('Well done! \u2B50', 'correct');
      } else {
        button.classList.add('is-wrong');
        button.disabled = true;
        setFeedback('Nice try! Let\u2019s try again.', 'retry');
      }
      // Feedback is applied synchronously above. Measure how long it took after the tap.
      var latency = performance.now() - (evt && evt.timeStamp ? evt.timeStamp : performance.now());
      if (isFinite(latency) && latency >= 0) maxLatency = Math.max(maxLatency, Math.round(latency * 10) / 10);
      if (typeof options.onFeedback === 'function') {
        options.onFeedback({ correct: correct, activityId: activityId, level: level, question: q });
      }
      if (correct) {
        timer = setTimeout(function () {
          index += 1;
          if (index >= questions.length) end(); else render();
        }, 1000);
      }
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
      var result = buildResult();
      container.innerHTML = '';
      var wrap = el('section', 'ppdk-summary');
      wrap.appendChild(el('h2', 'ppdk-prompt', result.completed ? 'All done! Great job!' : 'Good effort!'));
      wrap.appendChild(el('div', 'ppdk-visual', '\u2B50 ' + result.points));
      wrap.appendChild(el('p', 'ppdk-feedback ppdk-feedback--correct', 'You earned ' + result.points + ' points'));
      if (result.badges.length) wrap.appendChild(el('p', 'ppdk-badges', 'Badges: ' + result.badges.join(', ')));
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
      speak(result.completed ? 'All done! Great job!' : 'Good effort!');
      if (typeof options.onComplete === 'function') options.onComplete(result);
    }

    render();
    return { destroy: function () { finished = true; clearTimeout(timer); container.innerHTML = ''; } };
  }

  // Sends a finished result to the server. Rejects when offline so Member 5's queue can keep it.
  function postResult(result, endpoint) {
    return fetch(endpoint || '/api/learning/results', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result)
    }).then(function (res) {
      if (!res.ok) throw new Error('Server rejected the result (' + res.status + ')');
      return res.json();
    });
  }

  root.PPDKRunner = { start: start, postResult: postResult };
})(typeof window !== 'undefined' ? window : globalThis);
