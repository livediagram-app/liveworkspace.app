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
  designJoinedEmail: [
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
        host: 'bakery.livesite.app',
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
  accountDeletedEmail: '47ba398b5073aa80060ccbec318b1ade512a46548f3f1ebefd2cf38f2c85a31d',
  designJoinedEmail: 'ad8a6f4bca52b30a792d53d7c585464cdfe06018b7f29539ad0a5f3023ebbdb3',
  actionAssignedEmail: '0d5f4ef6e3d364f5236e21708e7a23580b2dd1ebf7997baa1b5ff9b967ddd669',
  approvalRequestedEmail: '1094a0360008af8a7577ac23c75ae024db2d9c9eadeb452f1575107eff11362d',
  mentionedEmail: '116fe59a54f69ca717cb86c65ccd07d27a920c1c0b1edfee4d504ecee876cf4f',
  commentNotificationEmail: '56d8e084e8c8d8b9d3f6724a51996acbc2b691b2c5cef5d41766f58aeeedf04e',
  milestoneEmail: 'a4f5f8bf1979600b8aba95f34fc9441e43ce89ebfc831b46ecaee6526cdd9275',
  firstShareEmail: 'a0dd60407bb8ce33a460ee57a59eb10bf3bb37766533b97717e3fdd423bd6e9b',
  accessRequestedEmail: '27fb6a642081bde5df49816c1fb86b7c6fb8edf8a8cc2a6f0954e067a0cb72ae',
  contactEmail: 'ec1e407476c8106bf72ecfb560c30072f56414f84f456ba5bde5142144a18ffc',
  accessGrantedEmail: 'a88d640f2d2bba3709d86686419c405545e32e9c04882801f581622c3e63abf3',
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
    if (recording()) console.log(`HASHES livesite ${JSON.stringify(renders())}`);
    expect(renders()).toEqual(EXPECTED);
  });
});
