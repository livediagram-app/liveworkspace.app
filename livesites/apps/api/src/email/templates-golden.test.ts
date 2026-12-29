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
  accountDeletedEmail: '400fd3e74a8e92649f240247b2d5ff4d42be0961bbb0337e2afda9cd4f4f2960',
  designJoinedEmail: 'fa2787a38d961e439164583fdc3878cf11c418c7d2ffde9114d6eaf77d9bc162',
  actionAssignedEmail: 'c9c9cf116ee68fe06668cac0d493a1ed37b46875ae113f2816d8fecbb9a9627f',
  approvalRequestedEmail: '6e90394e7a017791e5f1f83cd534dc81834e2722f4fdaa09288d5e66cdec442f',
  mentionedEmail: '94addbbd277dd75414fc349126e65288fc3fcdf0177b0f16f37d85a7fd4080fa',
  commentNotificationEmail: '7aa238b0d6a344ef0e99b9f7d7aad0d3152edb62d7fd56df7774a5e90905908c',
  milestoneEmail: 'bf626f65bf2e7edbeb7e1a33241b60110b7daae4baf580b971173da689855c7d',
  firstShareEmail: '38143142df56298eef145ff6092a2ddb6b53a1a9e0f0fdbfaa96d943dbb93a51',
  accessRequestedEmail: '1959aa8aa7e9a0679040e798362b68ca1f3c6da2b97a04ac841ea88b3d6506b9',
  contactEmail: '6076925a856891e108c1c40f6276d06f67481b55fd785f898f133fa03965c918',
  accessGrantedEmail: 'b7bc7562af1f0c9a3ff6604674ff6adcbeac5df5aebb9c6a1c5432687df6eee2',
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
