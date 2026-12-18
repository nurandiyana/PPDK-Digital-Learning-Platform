// Social skills: choose the kind thing to do.
(function (root) {
  var A = root.PPDKActivities;
  A.register(A.createMultipleChoiceActivity({
    id: 'social-sharing',
    title: 'Sharing is Caring',
    category: 'social',
    icon: '🤝',
    description: 'Choose the kind thing to do.',
    pool: function () {
      return [
        { prompt: 'Your friend has no toy. What do you do?', visual: '🧸', correct: 'Share', wrong: ['Hide it', 'Walk away'] },
        { prompt: 'Someone says hello. What do you say?', visual: '👋', correct: 'Hello!', wrong: ['Nothing', 'Go away'] },
        { prompt: 'You bump into someone. What do you say?', visual: '🙇', correct: 'Sorry', wrong: ['Nothing', 'Move!'] }
      ];
    }
  }));
})(typeof window !== 'undefined' ? window : globalThis);