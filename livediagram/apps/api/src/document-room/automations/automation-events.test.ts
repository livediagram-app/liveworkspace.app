import { describeAutomationEvents } from '@liveworkspace/api-core/testing/automation-events-suite';
import { describe, expect, it, vi } from 'vitest';
import { box, DOC, roomWorld, type RoomWorld, world } from './test-automation-world';
import { standingKey } from '@liveworkspace/automations/room';

async function started(
  tabs = [
    { id: 't1', name: 'Board', elements: [box('a')] },
    { id: 't2', name: 'Notes', elements: [] },
  ],
): Promise<RoomWorld> {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'debug').mockImplementation(() => undefined);
  const w = roomWorld();
  await w.create(tabs);
  return w;
}

const hearing = (w: RoomWorld, kind: string, more: Record<string, unknown> = {}) =>
  w.rule({ trigger: { kind, ...more } });

describeAutomationEvents(world, {
  readsThreads: true,
  versions: false,
  articles: false,
  comments: false,
  agentWrites: (id) => ({ op: 'set', target: 'a', fields: { label: `Signed by ${id}` } }),
  tabAddedByToken: 'Deploy Bot',
  standingKey: standingKey(),
});

describe('Poll Ended', () => {
  const POLL = {
    id: 'p1',
    question: 'Ship on Friday?',
    style: 'yesNo',
    options: [],
    startedAt: 1,
  };

  it('carries the question and the tally, the most chosen first, and never who answered what', async () => {
    const w = await started();
    await hearing(w, 'poll_ended');
    const host = w.connect('edit', 'Ana Costa', true);
    w.frame(host, { kind: 'op', op: { kind: 'poll-start', poll: POLL } });
    const voters = ['Ben', 'Cy', 'Di'].map((name) => w.connect('participate', name));
    for (const [i, value] of ['No', 'No', 'Yes'].entries())
      w.frame(voters[i]!, { kind: 'op', op: { kind: 'poll-answer', pollId: 'p1', value } });
    await w.room.pollAnswers;
    w.frame(host, { kind: 'op', op: { kind: 'poll-end', pollId: 'p1' } });
    const [event] = w.queued();
    expect(event).toMatchObject({
      id: 'poll:p1',
      kind: 'poll_ended',
      by: { id: '', name: 'Ana Costa' },
      role: 'editor',
      data: {
        'poll.question': 'Ship on Friday?',
        'poll.results': 'No: 2\nYes: 1',
        'poll.answers': 3,
      },
    });
    // No answer's key, no voter's name.
    const text = JSON.stringify(event);
    for (const name of ['Ben', 'Cy', 'Di']) expect(text).not.toContain(name);
    // The poll itself is let go, as ever.
    expect(w.room.poll.state).toBeNull();
  });

  it('queues nothing for an end that names no running poll', async () => {
    const w = await started();
    await hearing(w, 'poll_ended');
    const host = w.connect('edit', 'Ana', true);
    w.frame(host, { kind: 'op', op: { kind: 'poll-end', pollId: 'nope' } });
    expect(w.queued()).toEqual([]);
  });
});

describe('Question Asked', () => {
  const qa = { ...box('qa'), shape: 'qa-board' } as ReturnType<typeof box>;
  const ask = (w: RoomWorld, text: string, id = 'n1') =>
    w.room.handleQaWrite(
      new Request('https://room/qa', {
        method: 'POST',
        body: JSON.stringify({
          documentId: DOC,
          tabId: 't1',
          elementId: 'qa',
          action: { type: 'add', id, text, anonymous: false },
          actor: { voterId: 'v1', author: { name: 'Ben', color: '#111' }, now: Date.now() },
        }),
      }),
    );

  it('carries the note’s opening 500 characters and nobody’s name', async () => {
    const w = await started([{ id: 't1', name: 'Board', elements: [qa] }]);
    await hearing(w, 'question_asked');
    expect((await ask(w, `Why? ${'x'.repeat(600)}`)).status).toBe(200);
    const [event] = w.queued();
    expect(event).toMatchObject({ kind: 'question_asked', tab: 't1' });
    expect(String(event!.data!['question'])).toHaveLength(500);
    expect(event!.by).toBeUndefined();
  });

  it('is kept to a tab when the rule picks one, and a vote asks nothing', async () => {
    const w = await started([{ id: 't1', name: 'Board', elements: [qa] }]);
    await hearing(w, 'question_asked', { tab: 't1' });
    await ask(w, 'First');
    await w.room.handleQaWrite(
      new Request('https://room/qa', {
        method: 'POST',
        body: JSON.stringify({
          documentId: DOC,
          tabId: 't1',
          elementId: 'qa',
          action: { type: 'vote', noteId: 'n1', on: true },
          actor: { voterId: 'v2', author: null, now: Date.now() },
        }),
      }),
    );
    expect(w.queued().map((e) => e.kind)).toEqual(['question_asked']);
  });
});
