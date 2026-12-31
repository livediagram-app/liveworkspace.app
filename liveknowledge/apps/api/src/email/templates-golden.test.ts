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
  accessRequestedEmail: '26439a2b6ed369bb85b6852e95d118501bf5d091ca07c2f7165ef28cbf10644a',
  accessGrantedEmail: 'ad193722578cb349dcbce5e69362beb339a2260985b8d159e815ea392adc9834',
  approvalRequestedEmail: '7211fa3be4af301af69309178ce204c9c6af17a9ac92eb18a58518bdd2cb2638',
  accountDeletedEmail: '60b0b5f53af515ed960cca310d1d58c27ed9f7d833e8f5dd25bbb6d11bfabbf6',
  actionAssignedEmail: '947755fa183e805ec06562455bb8ccb08657ded6a5a031d026a4a7abc99dbbfc',
  commentNotificationEmail: '4cf80a2cd2ed3ddc26032d3b228bf7cf18d20dafc21790f42b257287bff04514',
  documentJoinedEmail: 'e33e4ae11e7ae464bc39d2a7d6c00d7c87f113d291e8c4381dfdd0706afa592a',
  firstShareEmail: '10cf06ec0efa054c01866a2f39cf83b64bbc7710619ee418fc3fc831adfb0e8c',
  mentionQuote: '8d3f68955246da293e50ef5ebbe33ecdd4a4b7e9d61945db180b8771a547ead9',
  mentionedEmail: '23f32f398785784195723f19036e98eae706e40280bdea2e2caea875835aa6dd',
  milestoneEmail: '1cf50df3a44b365c010e323e5f2330eb016441befa4276cf7a262578abf4b965',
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
    if (recording()) console.log(`HASHES liveknowledge ${JSON.stringify(renders())}`);
    expect(renders()).toEqual(EXPECTED);
  });
});
