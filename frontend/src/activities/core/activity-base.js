/*
 * ActivityBase: the contract every learning activity must follow, plus the registry.
 * Owner: Member 3 (Learning Activities) | Quality attribute: Modularity / Extensibility
 *
 * Plain JavaScript (no build step). Works in the browser (window.PPDKActivities)
 * and in Node tests (require).
 *
 * An activity is an object with:
 *   id           kebab-case text, unique, e.g. "numeracy-counting"
 *   title        text shown to teachers and children
 *   category     literacy | numeracy | cognitive | communication | daily-living | social
 *   levels       how many difficulty levels it supports (1 to 5)
 *   getQuestions(level)        returns an array of questions for one session
 *   checkAnswer(question, optionId)   returns true or false
 * A question is { id, prompt, visual?, speech?, options: [{ id, label }], answerId }.
 *
 * Most activities do not need to write this by hand: use createMultipleChoiceActivity().
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  root.PPDKActivities = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var CATEGORIES = ['literacy', 'numeracy', 'cognitive', 'communication', 'daily-living', 'social'];
  var registry = new Map();

  function fail(id, message) {
    throw new Error('Activity "' + id + '" is invalid: ' + message);
  }

  function shuffle(items) {
    var copy = items.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
    }
    return copy;
  }

  function validateQuestion(def, level, q) {
    var where = 'level ' + level + ' question';
    if (!q || typeof q.id !== 'string' || typeof q.prompt !== 'string' || !q.prompt) {
      fail(def.id, where + ' needs a text id and prompt');
    }
    if (!Array.isArray(q.options) || q.options.length < 2) fail(def.id, where + ' needs at least 2 options');
    var seen = {};
    q.options.forEach(function (o) {
      if (!o || typeof o.id !== 'string' || typeof o.label !== 'string') fail(def.id, where + ' has a bad option');
      if (seen[o.id]) fail(def.id, where + ' has duplicate option ids');
      seen[o.id] = true;
    });
    if (!seen[q.answerId]) fail(def.id, where + ' answerId is not one of the options');
    if (def.checkAnswer(q, q.answerId) !== true) fail(def.id, 'checkAnswer must accept the correct answer');
  }

  function validate(def) {
    var id = def && def.id;
    if (!def || typeof id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) fail(id, 'id must be kebab-case text');
    if (typeof def.title !== 'string' || !def.title) fail(id, 'title is required');
    if (CATEGORIES.indexOf(def.category) === -1) fail(id, 'category must be one of ' + CATEGORIES.join(', '));
    if (!Number.isInteger(def.levels) || def.levels < 1 || def.levels > 5) fail(id, 'levels must be a whole number from 1 to 5');
    if (typeof def.getQuestions !== 'function') fail(id, 'getQuestions(level) is required');
    if (typeof def.checkAnswer !== 'function') fail(id, 'checkAnswer(question, optionId) is required');
    for (var level = 1; level <= def.levels; level++) {
      var questions = def.getQuestions(level);
      if (!Array.isArray(questions) || questions.length === 0) {
        fail(id, 'getQuestions(' + level + ') must return at least one question');
      }
      questions.forEach(function (q) { validateQuestion(def, level, q); });
    }
  }

  function register(def) {
    def = Object.assign({ levels: 3, icon: '\u2B50', description: '' }, def);
    validate(def);
    if (registry.has(def.id)) throw new Error('Activity "' + def.id + '" is already registered');
    registry.set(def.id, Object.freeze(def));
    return def;
  }

  function get(id) { return registry.get(id) || null; }

  function list() {
    return Array.from(registry.values()).map(function (a) {
      return { id: a.id, title: a.title, category: a.category, icon: a.icon, description: a.description, levels: a.levels };
    }).sort(function (a, b) {
      return a.category === b.category ? a.title.localeCompare(b.title) : a.category.localeCompare(b.category);
    });
  }

  function reset() { registry.clear(); }

  /*
   * Helper that builds a full activity from a simple description.
   * spec.pool(level) returns items like
   *   { prompt: 'Which letter does this start with?', visual: '🍎', correct: 'A', wrong: ['B', 'M', 'S'] }
   * Optional: spec.questionsPerSession (default 5), spec.optionCount(level) (default level + 1, between 2 and 4).
   */
  function createMultipleChoiceActivity(spec) {
    var perSession = spec.questionsPerSession || 5;
    var optionCount = spec.optionCount || function (level) { return Math.min(4, Math.max(2, level + 1)); };
    return {
      id: spec.id,
      title: spec.title,
      category: spec.category,
      icon: spec.icon,
      description: spec.description,
      levels: spec.levels || 3,
      getQuestions: function (level) {
        return shuffle(spec.pool(level)).slice(0, perSession).map(function (item, index) {
          var count = Math.min(optionCount(level), item.wrong.length + 1);
          var labels = shuffle([item.correct].concat(shuffle(item.wrong).slice(0, count - 1)));
          var options = labels.map(function (label, i) { return { id: 'o' + (i + 1), label: label }; });
          var answer = options.filter(function (o) { return o.label === item.correct; })[0];
          return {
            id: spec.id + '-' + (index + 1),
            prompt: item.prompt,
            visual: item.visual,
            speech: item.speech || item.prompt,
            options: options,
            answerId: answer.id
          };
        });
      },
      checkAnswer: function (question, optionId) { return question.answerId === optionId; }
    };
  }

  return {
    CATEGORIES: CATEGORIES,
    register: register,
    get: get,
    list: list,
    reset: reset,
    validate: validate,
    shuffle: shuffle,
    createMultipleChoiceActivity: createMultipleChoiceActivity
  };
});
