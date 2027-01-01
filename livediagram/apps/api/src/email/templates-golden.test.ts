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
  accessRequestedEmail: '5ddbec2ccb8eb6b87038f9155805b7a826b31a68394c73def2dc4a2b8d75fc88',
  accessGrantedEmail: 'dc2de57b76e92043bd264a82d700c9c63666231a4b2d1c685fba8b78bbc7bbc1',
  approvalRequestedEmail: '07bf78bcb716c1fc53b3feafb180c579b516722ad6b0233e260a19e45cf7a682',
  accountDeletedEmail: '4a524c2cdb03309bef0ebe1bcb5bab5a97d79b8150603f531ba3155450036b04',
  actionAssignedEmail: '881e89c61d8896a788cfb3d37a72666780975cfa603912b691a1c524e3aae92c',
  commentNotificationEmail: '4cc25e404840b2c137df8a2e8a41382c0307c8dca61fd5ac384143d4ab78ce8d',
  documentJoinedEmail: '604468c94e256f0c208f3f8bd3fc0ec3ed2d351ffee7629574f03fc58bcb523b',
  firstShareEmail: '00db957ea85550f7adbf5abe05cf4d55654ae6905ba0f719a052e90f3d5637a7',
  mentionQuote: '8d3f68955246da293e50ef5ebbe33ecdd4a4b7e9d61945db180b8771a547ead9',
  mentionedEmail: '55774b82f5e35def8c53a0d1f8068e85a4fecadedb5c49849ed061412a059574',
  milestoneEmail: '02b3790cb8e3110e2225823e49d788f2db4e3352c83996151eb3edbe6f4b17d7',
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
    if (recording()) console.log(`HASHES livediagram ${JSON.stringify(renders())}`);
    expect(renders()).toEqual(EXPECTED);
  });
});

// People see livediagram's files as canvases (domain-language.md "Canvas"), so no email says "document" in its subject
// or words; only the `/document/<id>` link path, which is an address, keeps the old name.
describe('emails call the file a canvas', () => {
  it('says no "document" in any subject or visible text', () => {
    const offenders: string[] = [];
    for (const [name, value] of Object.entries(templates)) {
      const cases = FIXTURES[name];
      if (typeof value !== 'function' || name === 'mentionQuote' || !cases) continue;
      const fn = value as (...args: unknown[]) => { subject: string; html: string };
      for (const args of cases) {
        const email = fn(ENVS[0], ...args);
        const visible = `${email.subject} ${email.html.replace(/<[^>]*>/g, ' ')}`;
        if (/document/i.test(visible)) offenders.push(name);
      }
    }
    expect(offenders).toEqual([]);
  });
});
