/** Invented outreach data for tests and screenshots, worked out from the day it is given. `stamp` gives created and changed. */
export function seedOutreach(_today: string, days: string[], stamp: (day: string) => { created: string; changed: string }) {
  /** So many days ago. Before 0 it is still to come. */
  const day = (ago: number) => (ago >= 0 ? days[days.length - 1 - ago] : new Date(Date.parse(`${days.at(-1)}T00:00:00Z`) - ago * 86_400_000).toISOString().slice(0, 10))
  const t = (ago: number, way: string, text?: string) => ({ date: day(ago), way, ...(text ? { text } : {}) })
  const lead = (id: string, from: number, x: object) => ({ id, next: null, touches: [], ...x, ...stamp(day(from)) })
  return {
    leads: [
      lead('l-kite', 24, {
        name: 'Kite Labs', person: 'Mira', role: 'Growth intern', kind: 'internship', stage: 'talking', pay: '15k a month', link: 'https://kite-labs.example/jobs',
        next: { date: day(-1), what: 'Call at 4 PM' },
        touches: [t(24, 'sent', 'Three ideas for their sign-up page, and that I would like to try one.'), t(17, 'sent', 'Asked if the ideas had reached them.'), t(15, 'reply', 'Liked the second idea. Asked what else I have done.'), t(14, 'sent', 'Two samples, and when I am free.'), t(8, 'met', 'Twenty minutes. They need somebody from February on.'), t(2, 'reply', 'Wants a call on Friday at 4 to talk about the trial.')],
      }),
      lead('l-nova', 38, {
        name: 'Nova Studio', person: 'Ilan', role: 'Landing pages', kind: 'client', stage: 'offer', pay: '9k a page', next: { date: day(3), what: 'Answer their offer' },
        touches: [t(38, 'sent', 'Showed them their page beside a quicker one.'), t(31, 'reply', 'Busy until the end of the month, but interested.'), t(20, 'sent', 'Wrote again, as they had asked.'), t(19, 'reply', 'Yes, let us talk.'), t(12, 'met', 'They have four pages to do.'), t(4, 'reply', 'Offered 9k a page, four pages to begin with.')],
      }),
      lead('l-orbit', 1, { name: 'Orbit Tea', role: 'Social media intern', kind: 'internship', stage: 'write' }),
      lead('l-long', 11, {
        name: 'The Extraordinarily Long Named Lantern & Paper Company', person: 'Theodora Winterbottom', role: 'Research assistant for the spring catalogue', kind: 'other', stage: 'written',
        next: { date: day(0), what: 'Follow up' }, touches: [t(11, 'sent', 'Asked if they need help with the spring catalogue.')],
      }),
      lead('l-fern', 9, { name: 'Fernway', person: 'Bo', role: 'Product intern', kind: 'internship', stage: 'written', next: { date: day(-4), what: 'Follow up' }, touches: [t(9, 'sent', 'Short letter with one sample.'), t(3, 'sent', 'A second sample, on how people cancel.')] }),
      lead('l-paper', 21, {
        name: 'Paper Boat', person: 'Suri', role: 'Founder’s office', kind: 'internship', stage: 'trial', next: { date: day(-6), what: 'Hand in the task' },
        touches: [t(21, 'sent', 'Why I would like to work with them.'), t(18, 'reply', 'Sent me three questions.'), t(17, 'sent', 'My answers.'), t(10, 'reply', 'A task: how would I find their first 50 schools?'), t(1, 'note', 'Have a list of 34 so far.')],
      }),
      lead('l-moss', 27, { name: 'Moss & Tide', role: 'Newsletter', kind: 'client', stage: 'written', touches: [t(27, 'sent', 'Offered to write two issues.'), t(13, 'sent', 'Sent the first issue as a sample.')] }),
      lead('l-hum', 16, { name: 'Humble Robots', person: 'Ana', role: 'Community intern', kind: 'internship', stage: 'talking', touches: [t(16, 'sent', 'Three things people ask in their forum.'), t(6, 'reply', 'Passed it on to the one who decides, back after the holidays.')] }),
      lead('l-gull', 35, { name: 'Gull Coffee', role: 'Marketing intern', kind: 'internship', stage: 'no', touches: [t(35, 'sent', 'Letter and two samples.'), t(26, 'sent', 'Asked again.'), t(22, 'reply', 'No interns this winter, thanks.')] }),
    ],
  }
}
