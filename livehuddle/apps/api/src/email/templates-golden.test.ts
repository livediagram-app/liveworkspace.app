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
  milestoneEmail: [[10], [250]],
  firstShareEmail: [[]],
  callsBudgetEmail: [
    [{ level: 'off', usageGb: 1234.5, costUsd: 3.456, thresholdUsd: 5, mode: 'off' }],
    [{ level: 'audio-only', usageGb: 10, costUsd: 1, thresholdUsd: 1, mode: 'audio-only' }],
  ],
  mentionQuote: [['  a   b  '], ['word '.repeat(100)], ['x'.repeat(400)]],
};

const EXPECTED: Record<string, string> = {
  accessRequestedEmail: '78ab436e76323183445a1f78381b04e6f250cc15019a82b902361db31eadb298',
  accessGrantedEmail: 'ebe62f4926d44801ca44a28a4ad1aaf3820f18db1f85dd598e66c975f6744654',
  accountDeletedEmail: 'd83bf1b62a8a6b3f9bc8f6a75d36d84d17201b186d5e4a05180378842b63fd60',
  actionAssignedEmail: '824e65440452d61816b8d303714bb8aa9b7f20135b7d8cc4c385e35630eb294d',
  callsBudgetEmail: 'fd3baf5c60a12764b3ddbf89b1cebe95586b0f5e90643d8c25f52fe0a3c485a3',
  documentJoinedEmail: '91ae07395ae86ca2fbe953b1e539a31743766ec4f1d84d44859f6abddb78adcb',
  firstShareEmail: 'f96a029a89ce84ddae2fc8d6cbb36b88b705ab2531b36c81eb877b77f5eace3f',
  mentionQuote: '8d3f68955246da293e50ef5ebbe33ecdd4a4b7e9d61945db180b8771a547ead9',
  mentionedEmail: '7ecd985631347c0ce3c96c96f1ff545559afd47b0832a026a4ae5f79a7b02d54',
  milestoneEmail: '41b849ee1c9d4cb9486a5d31560afb4dea831e1bcc4ea844ffeeee5a61964cfc',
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
    if (recording()) console.log(`HASHES livehuddle ${JSON.stringify(renders())}`);
    expect(renders()).toEqual(EXPECTED);
  });
});
