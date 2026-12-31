import { describe, expect, it } from 'vitest';
import { summaryEmail, summaryFacts } from './summary-email';

const SECRET = 'SECRET';
// Every field a catchup or its person's file could hold, each private one filled with the same word.
const catchup = {
  id: 'r1',
  kind: 'catchup',
  date: '2026-05-04',
  sentiment: SECRET,
  headline: SECRET,
  time: SECRET,
  minutes: SECRET,
  parts: [
    { id: 'a', heading: 'The launch', text: 'We agreed the launch date.', shared: true },
    { id: 'b', heading: SECRET, text: SECRET, shared: false },
    { id: 'c', heading: SECRET, text: '   ', shared: true },
  ],
  themes: [SECRET],
  actions: [
    { id: 'x', text: 'Book the room', owner: SECRET, done: false, due: '2026-05-11' },
    { id: 'y', text: 'Send the notes', done: true, due: null },
  ],
  performance: [{ text: SECRET }],
  reminders: [SECRET],
  addedBy: SECRET,
};

describe('the summary email', () => {
  it('is given the date, the agreed actions and the shared parts, and nothing else', () => {
    expect(summaryFacts(catchup)).toEqual({
      date: '2026-05-04',
      parts: [{ heading: 'The launch', text: 'We agreed the launch date.' }],
      actions: [
        { text: 'Book the room', due: '2026-05-11' },
        { text: 'Send the notes', due: null },
      ],
    });
  });
  it('never holds a private word, in its subject, text or HTML', () => {
    const mail = summaryEmail(summaryFacts(catchup), null)!;
    expect(JSON.stringify(mail)).not.toContain(SECRET);
    expect(mail.subject).toBe('Your catchup on 4 May 2026');
    expect(mail.text).toContain('Book the room (by 11 May 2026)');
    expect(mail.text).toContain('Send the notes');
    expect(mail.html).toContain('<h3>The launch</h3>');
    expect(mail.text).toContain('We agreed the launch date.');
  });
  it('is not written when there is nothing to send', () => {
    expect(summaryEmail(summaryFacts({ ...catchup, parts: [], actions: [] }), null)).toBeNull();
  });
  it('holds one half without the other', () => {
    const only = (over: object) => summaryEmail(summaryFacts({ ...catchup, ...over }), null)!.text;
    expect(only({ parts: [] })).not.toContain('Notes');
    expect(only({ actions: [] })).not.toContain('Actions');
  });
  it('escapes what people wrote', () => {
    const parts = [{ heading: '', text: '<img src=x> & "so"', shared: true }];
    const { html } = summaryEmail(summaryFacts({ ...catchup, parts }), null)!;
    expect(html).toContain('&lt;img src=x&gt; &amp; &quot;so&quot;');
    expect(html).not.toContain('<img');
  });
  it('says who it is from, when that is known', () => {
    const mail = summaryEmail(summaryFacts(catchup), 'Olive <Owner>')!;
    expect(mail.text).toContain('From Olive <Owner>');
    expect(mail.html).toContain('From Olive &lt;Owner&gt;');
  });
});
