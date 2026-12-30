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
  ],
  actionAssignedEmail: [
    ['Bo <b>', { id: 'a b', name: 'N<' }, 'Do it', 'desc & more'],
    [null, null, ' X ', null],
    ['Bo', { id: 'x', name: ' ' }, 'a', 'y'.repeat(250)],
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
  ],
  milestoneEmail: [[10], [250]],
  firstShareEmail: [[]],
  contactEmail: [
    [
      {
        siteName: 'Bakery & Co',
        host: 'bakery.livesites.app',
        rows: [
          { label: 'Name', value: 'Ada <b>' },
          { label: 'Message', value: 'Two\nloaves' },
        ],
      },
    ],
    [{ siteName: '', host: null, rows: [] }],
  ],
  mentionQuote: [['  a   b  '], ['word '.repeat(100)], ['x'.repeat(400)]],
};

const EXPECTED: Record<string, string> = {
  mentionQuote: '8d3f68955246da293e50ef5ebbe33ecdd4a4b7e9d61945db180b8771a547ead9',
  accountDeletedEmail: '112202dbc71841e267efe9f7649cc3445a52b0090c93a6f4d499f928e8dd3f34',
  siteJoinedEmail: '9eb4fe35ac3133928312ca1523a6ecb5ac777e26aec172b01ef18ff316cdb8cd',
  actionAssignedEmail: '1677cb6893a0b739af6c112ff96abcdf9c118ab29392cf2181601b4b2b74ab9e',
  approvalRequestedEmail: '746cc4ca57a22bda38332386d4c8e3c7bb11605f3333af9e0be1de86248e1c21',
  mentionedEmail: '4523cbbeb615deae3288517b9e9538370e136794f03780b279cf4c6b56ca9631',
  commentNotificationEmail: '43e964a6b78e679a0e9ee1e6fbfd422f2f22fa34a108302ba4060afa769d58a9',
  milestoneEmail: '7e372011ee9d32388d5ab228d1da3950868453545ca9bc7cd0587b9893fc7f0f',
  firstShareEmail: '8e81ac4bced971386836e660b674f2ad0249d1f6bd79313f4f2d1b194942b0a2',
  accessRequestedEmail: '87ba00dcff8d1838d26cf115c036c4126561605de1d9a388445026798260de8d',
  contactEmail: 'bad8e3161c37440612c1b9690a78519cb2f268c21eb704d4404d170f59a6bf3b',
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
