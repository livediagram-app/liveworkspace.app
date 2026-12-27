import { afterEach, describe, expect, it, vi } from 'vitest';
import type { KnowledgePageReadResponse, SuggestEditResponse } from '@liveknowledge/api-schema';
import { knowledgeKit } from './knowledge-test-kit';

// A save landing while an Editor's accept is under way (docs/specs/030-knowledgebase/insights.md "Edits suggested by
// agents"): the suggestion is applied to the page as saved, and the save is kept.

// What happens right after each read of the stored page, in order: nothing once the list is empty.
const afterRead: (() => void)[] = [];
vi.mock('../changesets/stored-tab', async (original) => {
  const real = await original<typeof import('../changesets/stored-tab')>();
  return {
    ...real,
    readStoredTab: async (...args: Parameters<typeof real.readStoredTab>) => {
      const read = await real.readStoredTab(...args);
      afterRead.shift()?.();
      return read;
    },
  };
});
afterEach(() => {
  afterRead.length = 0;
});

const PAGE = '/api/documents/kb/pages/deploys';
const suggested = async () => {
  const kit = await knowledgeKit();
  const made = await kit.call('agent-stored', 'POST', `${PAGE}/suggestions`, {
    reason: 'The day changed.',
    before: 'Deploys go out on Tuesdays',
    after: 'Deploys go out on Mondays',
  });
  const { suggestion } = await made.json<SuggestEditResponse>();
  const save = (from: string, to: string) =>
    kit.db.sql
      .prepare(`UPDATE tabs SET data = replace(data, ?, ?), rev = rev + 1 WHERE id = 'deploys'`)
      .run(from, to);
  const accept = () =>
    kit.call('editor', 'POST', `/api/documents/kb/suggestions/${suggestion.id}/accept`);
  const markdown = async () =>
    (await (await kit.call('editor', 'GET', PAGE)).json<KnowledgePageReadResponse>()).page.markdown;
  return { save, accept, markdown };
};

describe('accepting a suggestion while the page is saved', () => {
  it('keeps the save and applies the suggestion to it', async () => {
    const { save, accept, markdown } = await suggested();
    afterRead.push(() => save('never on a Friday', 'never on a Thursday'));
    expect((await accept()).status).toBe(200);
    expect(await markdown()).toContain(
      'Deploys go out on Mondays after the morning standup, never on a Thursday.',
    );
  });

  it('writes nothing when the page never stops changing', async () => {
    const { save, accept, markdown } = await suggested();
    let n = 0;
    for (let i = 0; i < 12; i++) afterRead.push(() => save('standup', `standup ${n++}`));
    expect((await accept()).status).toBe(409);
    afterRead.length = 0;
    expect(await markdown()).toContain('Deploys go out on Tuesdays');
  });
});
