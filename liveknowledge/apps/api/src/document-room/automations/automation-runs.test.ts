import { describeAutomationRuns } from '@liveworkspace/api-core/testing/automation-runs-suite';
import { describe, expect, it, vi } from 'vitest';
import { SNAPSHOT_REVERTED_CLOSE, VERSION_NAMED_MAX } from '@liveknowledge/api-schema';
import { readGeneration } from '@liveworkspace/snapshots/server';
import type { Env } from '../../types';
import { box, DOC, roomWorld, type RoomWorld, world } from './test-automation-world';
import { VERSION_GONE, namesFullWords } from './kit-versions';

// The owner's day of emails to typed-in addresses, as accounts would answer it: room for all of them.
vi.mock('@liveworkspace/index-app', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/index-app')>()),
  accountsAllowance: () => async (asked: { count: number }) => asked.count,
}));

const BASE = `/api/documents/${DOC}`;

async function started(extra: Partial<Env> = {}): Promise<RoomWorld> {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'debug').mockImplementation(() => undefined);
  const w = roomWorld(extra);
  await w.create([
    { id: 't1', name: 'Letter', elements: [box('a', 'Checkout')] },
    { id: 't2', name: 'Deck', elements: [box('n', 'Remember')] },
  ]);
  return w;
}

// Run Rule, answered as how it ended and what each line of its run says.
async function runNow(w: RoomWorld, ruleId: string) {
  const res = await w.send('POST', `${BASE}/automations/${ruleId}/run`, {});
  const { run } = await res.json<{ run: { result: string; steps: { text: string }[] } }>();
  return { result: run.result, said: run.steps.map((s) => s.text) };
}

describeAutomationRuns(world, {
  generation: (env, id) => readGeneration((env as { DOCUMENT_DB: D1Database }).DOCUMENT_DB, id),
  revertedClose: SNAPSHOT_REVERTED_CLOSE,
  addsTabs: {
    template: 'blank-article',
    blank: 'blank-article',
    noun: 'knowledgebase',
    limit: '200 pages',
    drawn: ({ data }) => expect(data).toContain('"pages"'),
  },
  versions: { cap: VERSION_NAMED_MAX, gone: VERSION_GONE, full: namesFullWords },
  outlines: false,
});

describe('Summarise with AI', () => {
  it('sends the document’s outline, each tab under its name, and keeps the summary for the steps after', async () => {
    const asked: string[] = [];
    const AI = {
      run: async (_model: string, input: { messages: { content: string }[] }) => {
        asked.push(input.messages.map((m) => m.content).join('\n'));
        return { response: JSON.stringify({ summary: 'Checkout and notes.' }) };
      },
    };
    const w = await started({ AI });
    // An article reads as its Markdown.
    await w.send('PUT', `${BASE}/tabs/t3`, { id: 't3', name: 'Brief', elements: [] });
    await w.send(
      'POST',
      `${BASE}/tabs/t3/pages`,
      { article: { markdown: '# Remember\n\n- The launch list' } },
      { token: { name: 'Writer' } },
    );
    const rule = await w.rule({
      steps: [
        { kind: 'ai', task: 'summarise' },
        { kind: 'take_snapshot', name: '{{summary}}' },
      ],
    });
    const ran = await runNow(w, rule.id);
    expect(ran, ran.said.join(' | ')).toMatchObject({ result: 'done' });
    expect(asked).toHaveLength(1);
    for (const said of [
      '# Letter',
      'Checkout',
      '# Deck',
      'Remember',
      '# Brief',
      '- The launch list',
    ])
      expect(asked[0]).toContain(said);
    // Words only: no layouts list, no note on coordinates.
    expect(asked[0]).not.toContain('layouts ');
    expect(w.rows('SELECT name FROM snapshots WHERE item_id = ?', DOC)).toEqual([
      { name: 'Checkout and notes.' },
    ]);
  });
});
