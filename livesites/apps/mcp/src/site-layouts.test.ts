// list_site_layouts (docs/specs/024-agents/site-for-agents.md "list_site_layouts"): what a kind's layouts hold, from the
// bundled Section Library, to anyone signed in, with no call to the api.
import { describe, expect, it, vi } from 'vitest';
vi.mock('./image-result', () => ({ imageResult: vi.fn() }));
import { connectTestClient } from './mcp-test-client';

type Answer = {
  isError?: boolean;
  content: { text: string }[];
  structuredContent?: { kind: string; layouts: { layout: string }[] };
};

// Every api call answers as it does to a read-only token, a Viewer's or a Participant's: this tool makes none.
async function ask(layout: string) {
  const fetch = vi.fn(async () => Response.json({ error: 'read_only_token' }, { status: 403 }));
  const client = await connectTestClient(fetch);
  const answer = (await client.callTool({
    name: 'list_site_layouts',
    arguments: { layout },
  })) as unknown as Answer;
  return { answer, fetch };
}

describe('list_site_layouts', () => {
  it('answers a kind and one layout, whatever the caller may do to a site', async () => {
    const kind = await ask('text');
    expect(kind.answer.isError).not.toBe(true);
    expect(kind.answer.structuredContent!.layouts.map((l) => l.layout)).toContain('text.statement');
    const one = await ask('text.statement');
    expect(one.answer.structuredContent!.layouts).toHaveLength(1);
    // Telemetry aside, nothing is asked of the api: there is no site, so no role to check.
    const paths = [...kind.fetch.mock.calls, ...one.fetch.mock.calls].map((c) => JSON.stringify(c));
    expect(paths.filter((p) => p.includes('/sites'))).toEqual([]);
  });

  it('refuses a name that is no kind or layout, naming those there are', async () => {
    expect((await ask('banner')).answer).toMatchObject({
      isError: true,
      content: [
        { text: expect.stringContaining('No section kind "banner". Kinds: hero, features') },
      ],
    });
    expect((await ask('hero.nope')).answer.content[0]!.text).toContain('hero has hero.split');
  });
});
