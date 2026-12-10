import { describe, expect, it } from 'vitest';
import type { AiEditing } from '@liveknowledge/knowledge';
import { knowledgeKit, type Kit, type Who } from './knowledge-test-kit';

// `aiWrite` on a page read and a page made (ai-editing.md "For agents"; Work Tracker 1625): whether write_page takes
// the page for this caller now, so an agent's next step follows the knowledgebase's AI Editing instead of always
// steering it to a suggestion.

const readsWrite = async (kit: Kit, who: Who, tab: string) => {
  const res = await kit.call(who, 'GET', `/api/documents/kb/pages/${tab}`);
  expect(res.status).toBe(200);
  return (await res.json<{ page: { aiWrite?: boolean } }>()).page.aiWrite;
};
const makesWrite = async (kit: Kit, who: Who) => {
  const res = await kit.call(who, 'POST', '/api/documents/kb/pages', { title: 'Fresh' });
  expect(res.status).toBe(201);
  return (await res.json<{ aiWrite?: boolean; trust?: string }>()).aiWrite;
};

describe('aiWrite follows AI Editing', () => {
  it.each<[AiEditing, boolean]>([
    ['suggest', false],
    ['unverified', true],
    ['any', true],
  ])(
    '%s: an Editor’s agent reads a never-verified page with aiWrite %s',
    async (aiEditing, may) => {
      const kit = await knowledgeKit(undefined, undefined, { aiEditing });
      expect(await readsWrite(kit, 'agent', 'holidays')).toBe(may);
      expect(await makesWrite(kit, 'agent')).toBe(may);
    },
  );

  it.each<[AiEditing, boolean]>([
    ['suggest', false],
    ['unverified', false],
    ['any', true],
  ])('%s: a verified page reads aiWrite %s for an agent', async (aiEditing, may) => {
    const kit = await knowledgeKit(undefined, undefined, { aiEditing });
    expect(
      (await kit.call('editor', 'POST', '/api/documents/kb/pages/holidays/verify')).status,
    ).toBe(200);
    expect(await readsWrite(kit, 'agent', 'holidays')).toBe(may);
  });

  it.each<[Who, boolean]>([
    // A person writes as their role does, whatever AI Editing says; a Participant's or a Viewer's agent never.
    ['editor', true],
    ['participant', true],
    ['viewer', false],
    ['participant-agent', false],
    ['viewer-agent', false],
    ['agent-read-only', false],
  ])('%s reads aiWrite %s under Suggest Edits Only', async (who, may) => {
    const kit = await knowledgeKit(undefined, undefined, { aiEditing: 'suggest' });
    expect(await readsWrite(kit, who, 'holidays')).toBe(may);
  });

  it('agrees with write_page: where aiWrite is true the write goes, where false it is refused', async () => {
    for (const aiEditing of ['suggest', 'unverified', 'any'] as const) {
      const kit = await knowledgeKit(undefined, undefined, { aiEditing });
      const may = await readsWrite(kit, 'agent', 'holidays');
      const res = await kit.call('agent', 'PUT', '/api/documents/kb/pages/holidays', {
        markdown: 'Everyone takes the last two weeks of December off.',
      });
      expect(res.status < 300, aiEditing).toBe(may);
    }
  });
});
