// Literacy: match the picture to the letter it starts with.
(function (root) {
  var A = root.PPDKActivities;
  var WORDS = [
    ['🍎', 'A'], ['⚽', 'B'], ['🐱', 'C'], ['🐶', 'D'], ['🥚', 'E'], ['🐟', 'F'], ['🍇', 'G'], ['🎩', 'H'],
    ['🍦', 'I'], ['🧃', 'J'], ['🪁', 'K'], ['🍋', 'L'], ['🌙', 'M'], ['🥜', 'N'], ['🍊', 'O'], ['🐧', 'P']
  ];
  A.register(A.createMultipleChoiceActivity({
    id: 'literacy-letter-match',
    title: 'Letter Match',
    category: 'literacy',
    icon: '🔤',
    description: 'Pick the letter that the picture starts with.',
    pool: function (level) {
      var words = level === 1 ? WORDS.slice(0, 8) : WORDS;
      var letters = WORDS.map(function (w) { return w[1]; });
      return words.map(function (w) {
        return {
          prompt: 'Which letter does this start with?',
          visual: w[0],
          correct: level === 3 ? w[1].toLowerCase() : w[1],
          wrong: letters.filter(function (l) { return l !== w[1]; }).map(function (l) { return level === 3 ? l.toLowerCase() : l; })
        };
      });
    }
  }));
})(typeof window !== 'undefined' ? window : globalThis);
