import { describe, expect, it, vi } from 'vitest';
import { createEmailShell, createItemEmails, type ItemEmailBindings } from './item-emails';

type Env = { base: string };
const ENV = { base: 'https://app.test' };

const baseUrl = (env: Env) => env.base;
const shell = createEmailShell<Env>(
  {
    brand: '#123456',
    wordmarkAccent: '#123456',
    bandGradient: 'none',
    canvas: '#ffffff',
    logoPath: '/email/mark.png',
    wordmarkTail: 'boards',
    tagline: 'Boards.',
    accountFooter: 'You have an account.',
  },
  baseUrl,
);

function emails(over: Partial<ItemEmailBindings<Env, 'BoardJoined'>> = {}) {
  return createItemEmails<Env, 'BoardJoined'>({
    shell,
    baseUrl,
    escape: (text) => text.replace(/</g, '&lt;'),
    product: 'liveboards',
    noun: 'board',
    nouns: 'boards',
    itemUrl: (env, id) => `${env.base}/board/${id}`,
    inboxUrl: (env, requestId) => `${env.base}/inbox/${requestId}`,
    joinedKind: 'BoardJoined',
    cut: (text, chars) => text.slice(0, chars),
    freeToStart: 'The board',
    startText: 'Start a new board',
    jumpStraight: 'onto the board',
    ...over,
  });
}

// Each api pins the emails it sends whole (its email/templates-golden.test.ts); these are the bindings on their own.
describe('the emails every app sends about its item', () => {
  it('says the item with the app’s word and names, and carries where it is turned off', () => {
    const e = emails().itemJoinedEmail(ENV, { id: 'b1', name: '' }, null);
    expect(e.kind).toBe('BoardJoined');
    expect(e.subject).toBe('Someone opened one of your boards');
    expect(e.html).toContain('<strong>your board</strong>');
    expect(e.html).toContain('href="https://app.test/board/b1"');
    expect(e.unsubscribeUrl).toBe('https://app.test/explorer?settings=notifications');
  });

  it('escapes what a person wrote', () => {
    const { html } = emails().actionAssignedEmail(
      ENV,
      '<a>',
      { id: 'x', name: '<b>x' },
      '<i>',
      '<u>',
    );
    for (const tag of ['<a>', '<b>x', '<i>', '<u>']) expect(html).not.toContain(tag);
  });

  it('names no item, and opens the Explorer, for someone who cannot open it', () => {
    const { html } = emails().actionAssignedEmail(ENV, 'Bo', null, 'Do it', null);
    expect(html).toContain('You can’t open its board yet');
    expect(html).toContain('Open liveboards');
    expect(html).not.toContain('/board/');
  });

  it('cuts a long note as the app cuts one, and a short one not at all', () => {
    const cut = vi.fn(() => 'CUT');
    const ask = (note: string) =>
      emails({ cut }).approvalRequestedEmail(ENV, {
        requesterName: 'Bo',
        item: { id: 'x', name: 'N' },
        note,
        due: null,
      }).html;
    expect(ask('y'.repeat(200))).toContain('y'.repeat(200));
    expect(cut).not.toHaveBeenCalled();
    expect(ask('y'.repeat(201))).toContain('CUT…');
    expect(cut).toHaveBeenCalledWith('y'.repeat(201), 200);
  });

  it('opens a mention on the item, or where the app says', () => {
    const e = emails();
    expect(e.mentionedEmail(ENV, 'Bo', 'N', 'x', 'hi').html).toContain(
      'href="https://app.test/board/x"',
    );
    const at = { ctaText: 'Open the card', ctaHref: 'https://app.test/board/x#c' };
    const { html } = e.mentionedEmailAt(ENV, at, 'Bo', 'N', 'hi');
    expect(html).toContain('href="https://app.test/board/x#c"');
    expect(html).toContain('Open the card');
  });

  it('opens an access request in the app’s inbox, and has no switch for the answer', () => {
    const item = { id: 'x', name: 'N' };
    const asked = emails().accessRequestedEmail(ENV, {
      requestId: 'r1',
      requesterName: null,
      item,
      note: null,
    });
    expect(asked.html).toContain('https://app.test/inbox/r1');
    expect(asked.unsubscribeUrl).toBeDefined();
    const granted = emails().accessGrantedEmail(ENV, { granterName: 'Bo', item, level: 'view' });
    expect(granted.unsubscribeUrl).toBeUndefined();
  });
});
