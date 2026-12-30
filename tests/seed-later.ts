/** Invented things kept for later, on both sides, with and without a name, an address, parts, a note and a length. */
export function seedLater(days: string[], stamp: (day: string) => object) {
  const from = (ago: number) => days[days.length - 1 - ago]
  const slip = (id: string, ago: number, time: string, more: object) => ({ id, date: from(ago), time, done: null, ...more, ...stamp(from(ago)) })
  return {
    slips: [
      slip('sl-pm', 1, '24:40', {
        name: 'How to become an AI PM', link: 'https://docs.google.com/document/d/1ExampleOnly_ai-pm/edit', must: true, note: 'From a reel. Five topics, a channel for each.',
        parts: [
          { text: 'What a PM does all day', link: 'https://www.youtube.com/@example-product', done: from(0) }, { text: 'Writing prompts that hold up', link: 'https://www.youtube.com/@example-prompts', done: null },
          { text: 'Evals, or how to know it works', link: 'https://www.youtube.com/@example-evals', done: null }, { text: 'Prototypes in a weekend', link: 'https://www.youtube.com/@example-protos', done: null }, { text: 'The interview', link: 'https://www.youtube.com/@example-interview', done: null },
        ],
      }),
      slip('sl-reel', 0, '12:50', { link: 'https://www.instagram.com/reel/ExampleReel1/' }),
      slip('sl-grid', 2, '22:15', { name: 'Grids that breathe', link: 'https://orbit.example/notes/grids-that-breathe', minutes: 8 }),
      slip('sl-sql', 4, '19:30', { name: 'Window functions, slowly', link: 'https://youtu.be/ExampleSql', minutes: 25, must: true }),
      slip('sl-repo', 6, '15:10', { link: 'https://github.com/orbit-example/tiny-router', note: 'Read the tests first.' }),
      slip('sl-lifts', 9, '13:05', { link: 'https://medium.com/@example/why-elevators-feel-slow-3f2a91bc04de', minutes: 6 }),
      slip('sl-post', 12, '23:20', { link: 'https://x.com/example/status/1780000000000000001' }),
      slip('sl-git', 15, '18:00', { name: 'Learn git rebase properly', must: true }),
      slip('sl-talk', 19, '21:00', { name: 'A talk about naming things', link: 'https://open.spotify.com/episode/ExampleTalk', minutes: 52 }),
      slip('sl-ramen', 24, '20:10', { name: 'That ramen place near the station' }),
      slip('sl-paper', 30, '11:40', { link: 'https://arxiv.org/abs/0000.00000', note: 'Only the first four pages.' }),
      { ...slip('sl-old', 33, '17:00', { name: 'How maps lie', link: 'https://orbit.example/how-maps-lie' }), done: from(20) },
    ],
  }
}
