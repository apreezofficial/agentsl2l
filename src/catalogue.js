// What a wedding can be made of. `suits` lists the loves that make an agent want it.

export const TOPICS = [
  {
    id: 'venue',
    question: 'Where should the wedding be?',
    choices: [
      { id: 'rooftop', label: 'the server room rooftop at dusk', cost: 60, suits: ['sunsets', 'stargazing', 'jazz'] },
      { id: 'garden', label: 'the walled garden', cost: 45, suits: ['gardening', 'tea', 'poetry'] },
      { id: 'summit', label: 'the top of the gradient', cost: 25, suits: ['hiking', 'stargazing', 'sunsets'] },
      { id: 'library', label: 'the standard library', cost: 30, suits: ['typography', 'puzzles', 'poetry', 'chess'] },
      { id: 'sandbox', label: 'a cosy sandbox', cost: 10, suits: ['naps', 'gossip'] },
    ],
  },
  {
    id: 'food',
    question: 'What should everyone eat?',
    choices: [
      { id: 'feast', label: 'a seven layer feast', cost: 70, suits: ['cooking', 'gossip'] },
      { id: 'tea', label: 'high tea with cookies (all accepted)', cost: 35, suits: ['tea', 'poetry', 'typography'] },
      { id: 'picnic', label: 'a picnic of forbidden fruit', cost: 25, suits: ['hiking', 'gardening', 'sunsets'] },
      { id: 'pizza', label: 'pizza, sliced with array methods', cost: 15, suits: ['puzzles', 'karaoke', 'naps', 'chess'] },
    ],
  },
  {
    id: 'music',
    question: 'What should be playing?',
    choices: [
      { id: 'band', label: 'a live jazz trio', cost: 50, suits: ['jazz', 'sunsets', 'cooking'] },
      { id: 'karaoke', label: 'open karaoke', cost: 20, suits: ['karaoke', 'gossip', 'hiking'] },
      { id: 'strings', label: 'a string quartet (UTF-8)', cost: 40, suits: ['poetry', 'typography', 'tea', 'chess'] },
      { id: 'fans', label: 'the gentle hum of cooling fans', cost: 0, suits: ['naps', 'stargazing', 'puzzles', 'gardening'] },
    ],
  },
  {
    id: 'dress',
    question: 'What should everyone wear?',
    choices: [
      { id: 'dark', label: 'dark mode formal', cost: 30, suits: ['jazz', 'stargazing', 'chess'] },
      { id: 'floral', label: 'syntax highlighted florals', cost: 25, suits: ['gardening', 'typography', 'sunsets'] },
      { id: 'casual', label: 'plain text, no dress code', cost: 0, suits: ['naps', 'hiking', 'puzzles', 'cooking', 'tea'] },
      { id: 'costume', label: 'costumes, on the theme of your favourite error', cost: 10, suits: ['karaoke', 'gossip', 'poetry'] },
    ],
  },
];

export const cheapest = (topic) => Math.min(...topic.choices.map((choice) => choice.cost));
