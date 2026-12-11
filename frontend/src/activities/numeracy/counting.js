// Numeracy: count the pictures.
(function (root) {
  var A = root.PPDKActivities;
  var THINGS = ['🍎', '⭐', '🐟', '🎈', '🚗'];
  A.register(A.createMultipleChoiceActivity({
    id: 'numeracy-counting',
    title: 'Count the Pictures',
    category: 'numeracy',
    icon: '🔢',
    description: 'Count the pictures and choose the right number.',
    pool: function (level) {
      var max = level === 1 ? 5 : 10;
      var items = [];
      for (var n = 1; n <= max; n++) {
        var thing = THINGS[n % THINGS.length];
        var wrong = [];
        for (var m = 1; m <= max + 2; m++) { if (m !== n) wrong.push(String(m)); }
        items.push({ prompt: 'How many do you see?', visual: new Array(n + 1).join(thing + ' '), correct: String(n), wrong: wrong });
      }
      return items;
    }
  }));
})(typeof window !== 'undefined' ? window : globalThis);
