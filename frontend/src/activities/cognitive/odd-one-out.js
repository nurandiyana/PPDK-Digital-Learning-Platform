// Cognitive skills: find the picture that does not belong.
(function (root) {
  var A = root.PPDKActivities;
  var SETS = {
    1: [
      { same: ['🍎', '🍌', '🍇'], odd: '🚗', hint: 'Three are fruits.' },
      { same: ['🐶', '🐱', '🐰'], odd: '⚽', hint: 'Three are animals.' },
      { same: ['🚗', '🚌', '🚲'], odd: '🍌', hint: 'Three are things we ride.' },
      { same: ['👕', '👖', '👟'], odd: '🐟', hint: 'Three are things we wear.' },
      { same: ['🌞', '🌙', '⭐'], odd: '🥄', hint: 'Three are in the sky.' },
      { same: ['🥄', '🍴', '🥢'], odd: '🌧️', hint: 'Three help us eat.' }
    ],
    2: [
      { same: ['🍎', '🍓', '🍒'], odd: '🍌', hint: 'Three are red.' },
      { same: ['🐟', '🐬', '🐙'], odd: '🐔', hint: 'Three live in the sea.' },
      { same: ['🥛', '🧃', '☕'], odd: '🍞', hint: 'Three are drinks.' },
      { same: ['✏️', '🖍️', '🖊️'], odd: '🍕', hint: 'Three are for drawing.' },
      { same: ['🦁', '🐯', '🐱'], odd: '🐶', hint: 'Three are cats.' },
      { same: ['⚽', '🏀', '🎾'], odd: '🎲', hint: 'Three are balls.' }
    ]
  };
  A.register(A.createMultipleChoiceActivity({
    id: 'cognitive-odd-one-out',
    title: 'Odd One Out',
    category: 'cognitive',
    icon: '🧩',
    description: 'Find the picture that does not belong.',
    levels: 2,
    optionCount: function () { return 4; },
    pool: function (level) {
      return SETS[level].map(function (s) {
        return { prompt: 'Which one is different?', speech: 'Which one is different? ' + s.hint, correct: s.odd, wrong: s.same };
      });
    }
  }));
})(typeof window !== 'undefined' ? window : globalThis);
