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
    ['Al', 'P', 'p1', 't', 'card1/thr2'],
    ['Al', 'P', 'p1', 't', 'card1'],
  ],
  commentNotificationEmail: [
    ['N\nline <x>', 'i d', 'C & D'],
    ['', 'x', null],
    ['N', 'x', 'Al', true],
  ],
  milestoneEmail: [[10], [250]],
  firstShareEmail: [[]],
  mentionQuote: [['  a   b  '], ['word '.repeat(100)], ['x'.repeat(400)]],
};

const EXPECTED: Record<string, string> = {
  accessRequestedEmail: '7de757ae6e968d16b56988526358b37a5e9d55a60726504af90ba7fa839f4a09',
  accessGrantedEmail: 'a7d83430e446c6635a4fbcf95cf5c3550593169cb55bb240a7b165b3b0a15e10',
  approvalRequestedEmail: '0b7462a10344f027f8ac38b7e74175eeb95c72f59cb92b2d9d5ea3587c69645b',
  accountDeletedEmail: '4ce0910a35c300a161568447d49348301607cbfdc25c57b9ceef59808743665b',
  actionAssignedEmail: 'd5b29e75c4ae34a00c5c982a1bf2e14424725fa5eaecaf67a4d2596266e967fa',
  commentNotificationEmail: '7714a1ec4be30e61cd1a2e03fed2f0190c07562fe4839f9f354bc5ddf77ff444',
  designJoinedEmail: '11de2c27ba6fa2a2c3bb18b47920fbfa32e7cd0c954a9a1f248ac33b6d29a27c',
  firstShareEmail: 'fbcc4fbc8e609c3856840f3f037ed3ee2ed4d2ad3d89e59573f2413faf53e9fd',
  mentionQuote: '8d3f68955246da293e50ef5ebbe33ecdd4a4b7e9d61945db180b8771a547ead9',
  mentionedEmail: '952d4b2596dbd7cad4fd61ef7ea4fb0b7de1dbb6abc46159075c1e2b86163b11',
  milestoneEmail: 'a097164db81ed12dd4657c0b9e4175756a77c16b85af51fc277c27de450347aa',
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
    if (recording()) console.log(`HASHES livedesign ${JSON.stringify(renders())}`);
    expect(renders()).toEqual(EXPECTED);
  });
});
