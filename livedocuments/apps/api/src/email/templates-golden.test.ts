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
  documentJoinedEmail: [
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
  accessRequestedEmail: '7735803a40f19965ecc34121d3c1d7c4e1979259cc635775c131749fa7e1ffa8',
  accessGrantedEmail: '0e507c24c5355987b27154ec7b4bca3ffb2202549735ad85ff8384d02bcb59a6',
  approvalRequestedEmail: '452ad5173d514b1a64fa1e368c218b4980f6115fcb53b52ed6e1907732115ffa',
  accountDeletedEmail: '64e6e7742801c6717d4e770f7be372eb48012431ce1927b2a31e2d1df63a3336',
  actionAssignedEmail: '941190a244dd7e13a6e3a3283a7a4d55470e5ee982e72e44bf774727da22c1e9',
  commentNotificationEmail: 'a5ff71e1c8e93c018c5c3b8ef8a160ed0bb3c2e63bc360681bbab998f1f31dac',
  documentJoinedEmail: 'ac0466653a7775d60512adcc62a842befcabd3e3959b2f00cd548cfd486e9feb',
  firstShareEmail: 'fe50123ff0376dffcef859e3192b859fb916e2a8087e5175e18eae7712e18b9e',
  mentionQuote: '8d3f68955246da293e50ef5ebbe33ecdd4a4b7e9d61945db180b8771a547ead9',
  mentionedEmail: '0f3b7fe8bfa9a782bb3123db8e0a3f971f015a0b96d694a502fa916d97639e5c',
  milestoneEmail: '1db52c7c0f07c0309c839b530da329a7eed9a1697f1f4c3913e02fa6a7b11a12',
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
    if (recording()) console.log(`HASHES livedocuments ${JSON.stringify(renders())}`);
    expect(renders()).toEqual(EXPECTED);
  });
});
