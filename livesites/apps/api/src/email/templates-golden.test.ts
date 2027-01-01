import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Env } from '../types';
import * as templates from './templates';

// Every email this api sends, rendered from fixed inputs and pinned by hash: subjects and bodies stay byte for byte
// what they were before the shared layout (@liveworkspace/email/layout) took the shell, and any change to one shows
// here. Re-record a hash (RECORD_EMAIL_HASHES=1 prints them) only for a change to an email that is meant.
// Node's environment, read without the node types this Worker's tsconfig leaves out.
const recording = () =>
  !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
    .RECORD_EMAIL_HASHES;

const ENVS = [{}, { APP_BASE_URL: 'https://www.example.app/' }] as unknown as Env[];

const FIXTURES: Record<string, unknown[][]> = {
  accessRequestedEmail: [
    [
      {
        requestId: 'req 1',
        requesterName: 'Ana <a>',
        item: { id: 'a b', name: 'N<' },
        note: 'on & in',
      },
    ],
    [{ requestId: 'r2', requesterName: null, item: { id: 'x', name: ' ' }, note: null }],
  ],
  accessGrantedEmail: [
    [{ granterName: 'Bo <b>', item: { id: 'a b', name: 'N<' }, level: 'view' }],
    [{ granterName: null, item: { id: 'x', name: '' }, level: 'edit' }],
  ],
  accountDeletedEmail: [[]],
  siteJoinedEmail: [
    [{ id: 'a b', name: 'Q3 <plan> & "x"' }, 'Ann'],
    [{ id: 'x', name: '' }, null],
    [{ id: 'x', name: '  ' }, '  '],
  ],
  approvalRequestedEmail: [
    [
      {
        requesterName: 'Ada <a>',
        item: { id: 'a b', name: 'N<' },
        note: 'n & m',
        due: '2026-11-20',
      },
    ],
    [{ requesterName: null, item: { id: 'x', name: ' ' }, note: null, due: null }],
    [
      {
        requesterName: 'Bo',
        item: { id: 'x', name: 'N' },
        note: `${'y'.repeat(199)}😀 more`,
        due: null,
      },
    ],
  ],
  actionAssignedEmail: [
    ['Bo <b>', { id: 'a b', name: 'N<' }, 'Do it', 'desc & more'],
    [null, null, ' X ', null],
    ['Bo', { id: 'x', name: ' ' }, 'a', 'y'.repeat(250)],
    // A due day, and an emoji the preview's cut falls in.
    ['Bo', { id: 'x', name: 'N' }, 'a', `${'y'.repeat(199)}😀 more`, '2026-12-03'],
    [null, null, 'a', null, 'soon'],
  ],
  mentionedEmail: [
    ['Al', 'Name <1>', 'id/1', 'hi <b>there</b>'],
    [null, '', 'x', 'word '.repeat(100)],
    // A site's section thread: the button opens it (section-comments.md "Inbox and notifications").
    ['Al', 'P', 'p1', 't', { tabId: 't1', elementId: 'section-thread-a' }],
    ['Al', 'P', 'p1', 't', null],
  ],
  commentNotificationEmail: [
    ['N\nline <x>', 'i d', 'C & D'],
    ['', 'x', null],
    ['N', 'x', 'Al', true],
  ],
  milestoneEmail: [[10], [250]],
  firstShareEmail: [[]],
  enquiriesWaitingEmail: [
    [
      {
        count: 3,
        siteName: 'Bakery & Co',
        url: 'https://www.livesites.app/site/a?enquiries=unsent',
        why: ['The form’s rule is off.', 'Two & <b>'],
        days: 90,
        full: null,
      },
    ],
    [{ count: 1, siteName: '', url: 'https://x.test', why: [], days: 90, full: 5000 }],
    [{ count: 0, siteName: 'B', url: 'https://x.test', why: [], days: 90, full: 5000 }],
  ],
  mentionQuote: [['  a   b  '], ['word '.repeat(100)], ['x'.repeat(400)]],
};

const EXPECTED: Record<string, string> = {
  mentionQuote: '8d3f68955246da293e50ef5ebbe33ecdd4a4b7e9d61945db180b8771a547ead9',
  accountDeletedEmail: '112202dbc71841e267efe9f7649cc3445a52b0090c93a6f4d499f928e8dd3f34',
  siteJoinedEmail: '9eb4fe35ac3133928312ca1523a6ecb5ac777e26aec172b01ef18ff316cdb8cd',
  actionAssignedEmail: 'ddf340ba80e999b06106813f1421612ee27b96679087bceb480f565713cce5b4',
  approvalRequestedEmail: 'eb3ffe3b18ec620ec2464d9f6e9b7407d39cb402e0da58139db47978ed7f10cd',
  mentionedEmail: '4523cbbeb615deae3288517b9e9538370e136794f03780b279cf4c6b56ca9631',
  commentNotificationEmail: '76a52c05e1c95f59be2240535ea21da7b535976403a3be45ffd3f0c6ffde2b9a',
  milestoneEmail: '7e372011ee9d32388d5ab228d1da3950868453545ca9bc7cd0587b9893fc7f0f',
  firstShareEmail: '8e81ac4bced971386836e660b674f2ad0249d1f6bd79313f4f2d1b194942b0a2',
  accessRequestedEmail: '87ba00dcff8d1838d26cf115c036c4126561605de1d9a388445026798260de8d',
  enquiriesWaitingEmail: '048d07b06bd656564f7a1534529ea91b10de0f307b4ccac1e204d5a670954bde',
  accessGrantedEmail: '876877b7ab5d58981e1ed78501868ee83b2e4982015496d7fff2b60cd9c112ba',
};

function renders(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(templates)) {
    if (typeof value !== 'function') continue;
    const cases = FIXTURES[name];
    if (!cases) throw new Error(`no fixtures for ${name}`);
    const fn = value as (...args: unknown[]) => unknown;
    const results =
      name === 'mentionQuote'
        ? cases.map((args) => fn(...args))
        : ENVS.flatMap((env) => cases.map((args) => fn(env, ...args)));
    out[name] = createHash('sha256').update(JSON.stringify(results)).digest('hex');
  }
  return out;
}

describe('rendered emails stay byte-identical', () => {
  it('matches every pinned hash', () => {
    if (recording()) console.log(`HASHES livesites ${JSON.stringify(renders())}`);
    expect(renders()).toEqual(EXPECTED);
  });
});
