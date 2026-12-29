// @vitest-environment jsdom
// Build with AI's runner (docs/specs/030-site/site-ai.md "Build with AI's page"): the brief goes out, the reply's
// sections land on the page in one commit, after what it holds; Cancel stops it, a failure keeps its words for Try
// Again, and a page deleted meanwhile is left alone.
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addPage, sectionsOf, type Site } from '@livesites/design/site';
import { blankSite, variantsOf } from '@livesites/templates/site';
import {
  BUILD_UNREADABLE,
  readBuildWithAi,
  retryPageBuild,
  startPageBuild,
  stopPageBuild,
  usePageBuild,
  withBuiltPage,
  writeBuildWithAi,
} from './page-build';

const hero = variantsOf('hero')[0]!.id;
const text = variantsOf('text')[0]!.id;
const REPLY = JSON.stringify({
  description: 'How we price.',
  sections: [
    { variant: hero, content: { heading: 'Pricing', body: 'Plans from £9.' } },
    { variant: text, content: { heading: 'What is in it', body: 'Everything.' } },
  ],
});

function setup() {
  const before = blankSite('Shop');
  const { site, pageId } = addPage(before, 'Pricing');
  let now: Site = site;
  const commit = vi.fn((fn: (s: Site) => Site) => {
    now = fn(now);
  });
  return {
    before,
    pageId: pageId!,
    commit,
    get now() {
      return now;
    },
    set now(s: Site) {
      now = s;
    },
  };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => localStorage.clear());

describe('withBuiltPage', () => {
  it("lands the reply's sections after the page's own, with its search description, in one change", () => {
    const { now, pageId } = setup();
    const built = withBuiltPage(now, pageId, REPLY, 'Page to build: Pricing\nPrices: none given');
    const own = sectionsOf(built, pageId);
    expect(own.map((s) => s.variant)).toEqual([hero, text]);
    expect(built.pages.find((p) => p.id === pageId)?.seo?.description).toBe('How we price.');
    // A price the brief does not give is its placeholder.
    expect(JSON.stringify(own[0]!.root)).toContain('Your price');
  });

  it('leaves the site as it is for a page that has gone or a reply that does not read', () => {
    const { now, pageId } = setup();
    expect(withBuiltPage(now, 'gone', REPLY, '')).toBe(now);
    expect(withBuiltPage(now, pageId, 'nope', '')).toBe(now);
  });
});

describe('startPageBuild', () => {
  it('sends the brief and commits once when the reply is in', async () => {
    const t = setup();
    const send = vi.fn(async () => REPLY);
    startPageBuild(t.pageId, 'Pricing', { send, site: t.now, commit: t.commit });
    await settle();
    expect(send).toHaveBeenCalledTimes(1);
    expect((send.mock.calls[0] as unknown as [string])[0]).toMatch(/^Page to build: Pricing\n/);
    expect(t.commit).toHaveBeenCalledTimes(1);
    expect(sectionsOf(t.now, t.pageId)).toHaveLength(2);
  });

  it('stops on Cancel and commits nothing', async () => {
    const t = setup();
    let signal: AbortSignal | undefined;
    const send = vi.fn(
      (_: string, s: AbortSignal) =>
        new Promise<string>((_, reject) => {
          signal = s;
          s.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }),
    );
    startPageBuild(t.pageId, 'Pricing', { send, site: t.now, commit: t.commit });
    stopPageBuild(t.pageId);
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(t.commit).not.toHaveBeenCalled();
  });

  it("keeps a failure's words, and Try Again sends again", async () => {
    const t = setup();
    const send = vi
      .fn<(w: string, s: AbortSignal) => Promise<string>>()
      .mockRejectedValueOnce(new Error('You have used today’s AI.'))
      .mockResolvedValueOnce('not a page')
      .mockResolvedValueOnce(REPLY);
    const hook = renderHook(() => usePageBuild(t.pageId));
    act(() => startPageBuild(t.pageId, 'Pricing', { send, site: t.now, commit: t.commit }));
    expect(hook.result.current?.status).toBe('building');
    await act(settle);
    expect(hook.result.current).toMatchObject({
      status: 'failed',
      message: 'You have used today’s AI.',
    });
    expect(t.commit).not.toHaveBeenCalled();
    act(() => retryPageBuild(t.pageId));
    await act(settle);
    expect(hook.result.current?.message).toBe(BUILD_UNREADABLE);
    act(() => retryPageBuild(t.pageId));
    await act(settle);
    expect(send).toHaveBeenCalledTimes(3);
    expect(t.commit).toHaveBeenCalledTimes(1);
    expect(hook.result.current).toBeNull();
  });
});

describe('the remembered choice', () => {
  it('is off until turned on, and remembered in this browser', () => {
    expect(readBuildWithAi()).toBe(false);
    writeBuildWithAi(true);
    expect(readBuildWithAi()).toBe(true);
    writeBuildWithAi(false);
    expect(readBuildWithAi()).toBe(false);
  });
});
