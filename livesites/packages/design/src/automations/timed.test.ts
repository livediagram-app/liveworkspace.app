// The steps of a timed change (docs/specs/040-publishing/timed-changes.md "What a rule may change"): what each reads,
// refuses, says of itself and of a test, and puts up.
import { describe, expect, it } from 'vitest';
import { readItemRule } from '@liveworkspace/automations/item';
import type { ItemPart } from '@liveworkspace/automations/item';
import { KINDS } from './kinds';
import { changePart, isTimedRule, partsOfStep, putBack, showNotice, timedPictures } from './timed';

const read = (step: object) =>
  readItemRule(
    { name: 'A', trigger: { kind: 'manual' }, conditions: [], steps: [step], timeZone: 'UTC' },
    KINDS,
  );
const held = (step: object): ItemPart => {
  const r = read(step);
  if (!('body' in r)) throw new Error(JSON.stringify(r));
  return r.body.steps[0]!;
};
const change = (over: object) => ({ kind: 'change_part', section: 's', node: 'n', ...over });
const notice = (to: object) => ({ kind: 'show_notice', words: 'Hi', link: { words: 'Go', to } });
const ctx = { fill: (w: string) => w.replaceAll('{{rule}}', 'Closed') } as never;

describe('what a rule may hold', () => {
  it('a link to a page, a section, an email or an address', () => {
    for (const to of [
      { kind: 'page', pageId: 'menu' },
      { kind: 'section', sectionId: 'hours' },
      { kind: 'email', email: 'hello@example.com' },
      { kind: 'url', url: 'https://example.com' },
    ]) {
      expect(held(notice(to))).toMatchObject({ link: { words: 'Go', to } });
      expect(held(change({ link: to }))).toMatchObject({ link: to });
    }
  });

  it('no link that runs, no value in one, and no email that isn’t', () => {
    for (const to of [
      { kind: 'url', url: 'javascript:alert(1)' },
      { kind: 'email', email: 'not an email' },
      { kind: 'email', email: '{{webhook.to}}' },
      { kind: 'page', pageId: '' },
    ])
      expect(read(change({ link: to })), JSON.stringify(to)).toHaveProperty('error');
  });

  it('a picture’s address and description, and no value in either', () => {
    expect(
      held(change({ picture: { src: 'https://example.com/a.jpg', alt: ' A cake ' } })),
    ).toMatchObject({ picture: { src: 'https://example.com/a.jpg', alt: 'A cake' } });
    for (const picture of [
      { src: 'https://example.com/{{card.title}}.jpg' },
      { src: 'https://example.com/a.jpg', alt: '{{webhook.alt}}' },
      { src: 'javascript:alert(1)' },
    ])
      expect(read(change({ picture })), JSON.stringify(picture)).toHaveProperty('error');
  });

  it('a change that changes nothing is refused', () => {
    expect(read(change({}))).toHaveProperty('error');
  });

  it('a put back names a rule, or its own', () => {
    expect(held({ kind: 'put_back' })).toEqual({ kind: 'put_back' });
    expect(held({ kind: 'put_back', change: 'r1', name: ' Closed ' })).toEqual({
      kind: 'put_back',
      change: 'r1',
      name: 'Closed',
    });
  });
});

describe('what each says', () => {
  const said = (parts: readonly object[]) => parts.map((p) => (p as { chip: string }).chip);

  it('in the rule’s sentence', () => {
    expect(said(showNotice.words({ kind: 'show_notice', words: 'We’re  closed' }, ctx))).toEqual([
      'Show the Notice “We’re closed”',
    ]);
    const long = showNotice.words({ kind: 'show_notice', words: 'x'.repeat(90) }, ctx);
    expect(said(long)[0]).toMatch(/x…”$/);
    const named = { kind: 'change_part', section: 's', node: 'n', name: 'Button · Book' } as const;
    expect(said(changePart.words({ ...named, text: 'Sold Out' }, ctx))).toEqual([
      'Change “Button · Book”',
    ]);
    expect(said(changePart.words(changePart.defaults() as never, ctx))).toEqual([
      'Change Part of a Page',
    ]);
    expect(said(putBack.words({ kind: 'put_back' }, ctx))).toEqual(['Put It Back']);
    expect(said(putBack.words({ kind: 'put_back', change: '' }, ctx))).toEqual([
      'Put Back a Rule’s Change',
    ]);
    expect(said(putBack.words({ kind: 'put_back', change: 'r', name: 'Sale' }, ctx))).toEqual([
      'Put Back “Sale”',
    ]);
  });

  it('in a test, with its words filled in and whether a person is asked', () => {
    expect(showNotice.would({ kind: 'show_notice', words: '{{rule}}' }, ctx)).toBe(
      'Would show the notice “Closed”',
    );
    expect(
      changePart.would(
        { kind: 'change_part', section: 's', node: 'n', text: '{{card.title}}' },
        ctx,
      ),
    ).toBe('Would ask a person first, then change a part to “{{card.title}}”');
    expect(
      changePart.would({ kind: 'change_part', section: 's', node: 'n', link: null }, ctx),
    ).toBe('Would change a part');
    expect(putBack.would({ kind: 'put_back' }, ctx)).toBe('Would put back what this rule changed');
    expect(putBack.would({ kind: 'put_back', change: 'r', name: 'Sale' }, ctx)).toBe(
      'Would put back “Sale”',
    );
  });
});

describe('what goes up', () => {
  const same = (w: string) => w;

  it('a notice with its link, a section on the devices it was on, and nothing for any other step', () => {
    const to = { kind: 'page', pageId: 'menu' };
    expect(partsOfStep(notice(to) as never, same)).toEqual([
      { kind: 'notice', notice: { words: 'Hi', link: { words: 'Go', to } } },
    ]);
    const section = { kind: 'show_section', section: 's', show: true, live: true };
    expect(partsOfStep({ ...section, except: ['phone'], name: 'Offer' }, same)).toEqual([
      {
        kind: 'part',
        target: { sectionId: 's', nodeId: '', field: 'shown' },
        now: { show: true, except: ['phone'] },
        name: 'Offer',
      },
    ]);
    expect(partsOfStep({ kind: 'publish_site' }, same)).toEqual([]);
  });

  it('finds a timed step and its pictures inside an If / Else', () => {
    const picture = { src: 'https://example.com/a.jpg', alt: '' };
    const branched = (side: 'then' | 'else') => ({
      steps: [{ kind: 'if', then: [], else: [], [side]: [change({ picture })] }],
    });
    for (const side of ['then', 'else'] as const) {
      expect(isTimedRule(branched(side) as never)).toBe(true);
      expect(timedPictures(branched(side) as never)).toEqual([picture.src]);
    }
    const draft = { kind: 'show_section', section: 's', show: true };
    expect(isTimedRule({ steps: [draft] })).toBe(false);
  });
});

describe('a card that moves', () => {
  const trigger = (moves: object) =>
    readItemRule(
      {
        name: 'A',
        trigger: { kind: 'connected_changed', moves },
        conditions: [],
        steps: [{ kind: 'publish_site' }],
        timeZone: 'UTC',
      },
      KINDS,
    );

  it('reads any card, or one by its id, and says which', () => {
    const any = trigger({ to: ' Sold Out ' });
    expect(any).toMatchObject({ body: { trigger: { moves: { to: 'Sold Out' } } } });
    const one = trigger({ to: 'Sold Out', card: 'c1', title: 'Wreath Class' });
    expect(one).toMatchObject({
      body: { trigger: { moves: { to: 'Sold Out', card: 'c1', title: 'Wreath Class' } } },
    });
    const kind = KINDS.trigger('connected_changed')!;
    const words = (r: unknown) =>
      (kind.words((r as { body: { trigger: never } }).body.trigger, ctx)[0] as { chip: string })
        .chip;
    expect(words(any)).toBe('A Card Moves to “Sold Out”');
    expect(words(one)).toBe('“Wreath Class” Moves to “Sold Out”');
  });

  it('needs a column', () => {
    expect(trigger({ to: '' })).toHaveProperty('error');
  });
});
