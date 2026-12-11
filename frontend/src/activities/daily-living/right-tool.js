// Daily living: choose the right everyday item.
(function (root) {
  var A = root.PPDKActivities;
  var ITEMS = [
    ['We brush our teeth with a…', '🦷', '🪥 Toothbrush'],
    ['We wash our hands with…', '🖐️', '🧼 Soap'],
    ['We drink water from a…', '💧', '🥛 Cup'],
    ['We sleep in a…', '😴', '🛏️ Bed'],
    ['We eat soup with a…', '🍲', '🥄 Spoon'],
    ['When it rains we use an…', '🌧️', '☂️ Umbrella'],
    ['We wear these on our feet…', '🦶', '👟 Shoes'],
    ['After a bath we dry with a…', '🛁', '🧺 Towel']
  ];
  var ALL = ITEMS.map(function (i) { return i[2]; });
  A.register(A.createMultipleChoiceActivity({
    id: 'daily-living-right-tool',
    title: 'Pick the Right Thing',
    category: 'daily-living',
    icon: '🪥',
    description: 'Choose the everyday item we use for each job.',
    pool: function () {
      return ITEMS.map(function (i) {
        return { prompt: i[0], visual: i[1], correct: i[2], wrong: ALL.filter(function (x) { return x !== i[2]; }) };
      });
    }
  }));
})(typeof window !== 'undefined' ? window : globalThis);
