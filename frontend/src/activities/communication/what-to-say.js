// Communication: choose the right words for what you need.
(function (root) {
  var A = root.PPDKActivities;
  var ITEMS = [
    ['You are thirsty. What do you say?', '🥤', 'I want a drink, please.'],
    ['You are hungry. What do you say?', '🍽️', 'I want to eat, please.'],
    ['You need the toilet. What do you say?', '🚻', 'May I go to the toilet?'],
    ['Someone gives you a gift. What do you say?', '🎁', 'Thank you!'],
    ['You need help. What do you say?', '🙋', 'Can you help me, please?'],
    ['You are tired. What do you say?', '😴', 'I want to rest.'],
    ['It is time to go home. What do you say?', '🏠', 'Goodbye!']
  ];
  var ALL = ITEMS.map(function (i) { return i[2]; });
  A.register(A.createMultipleChoiceActivity({
    id: 'communication-what-to-say',
    title: 'What Do I Say?',
    category: 'communication',
    icon: '💬',
    description: 'Choose the right words for what you need.',
    pool: function () {
      return ITEMS.map(function (i) {
        return { prompt: i[0], visual: i[1], correct: i[2], wrong: ALL.filter(function (x) { return x !== i[2]; }) };
      });
    }
  }));
})(typeof window !== 'undefined' ? window : globalThis);