// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livesites/design';
import { UNTITLED_DESIGN_NAME, type TemplateKind } from '@livesites/templates';
import { useTemplateFlow } from './useTemplateFlow';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));

// A template picked on the first tab names a site still on a default name after itself; a name someone
// gave it, or a later tab's template, never does.

// `gained`: the first tab had a collaborator's element by the time the commit ran (the start saw it empty).
async function pick(kind: TemplateKind, designName: string, onTab = 't1', gained = false) {
  const seen: Tab[] = [
    { id: 't1', name: 'Tab 1', elements: [] },
    { id: 't2', name: 'Tab 2', elements: [] },
  ];
  let tabs: Tab[] = gained
    ? seen.map((t, i) =>
        i === 0 ? { ...t, elements: [{ id: 'theirs', type: 'shape' }] as Tab['elements'] } : t,
      )
    : seen;
  const nameDesign = vi.fn();
  const { result, rerender } = renderHook(
    ({ shown }: { shown: Tab[] }) =>
      useTemplateFlow({
        activeId: onTab,
        tabs: shown,
        selfParticipant: { id: 'me', name: 'Me', color: '#000' } as never,
        designName,
        nameDesign,
        getViewportCenter: () => ({ x: 0, y: 0 }),
        commitTabs: (update) => {
          tabs = update(tabs);
        },
        confirmName: vi.fn(),
        setSelectedId: vi.fn(),
        setEditingId: vi.fn(),
        setSelfParticipant: vi.fn(),
        setIdentityPromptOpen: vi.fn(),
        requestFit: vi.fn(),
        putToolDown: vi.fn(),
        markTabLoaded: vi.fn(),
      }),
    { initialProps: { shown: seen } },
  );
  // The pick starts on the tabs the start saw; by the time its builders have loaded the editor holds `tabs`.
  let picked: Promise<void> | undefined;
  act(() => {
    picked = result.current.chooseTemplate(kind);
  });
  rerender({ shown: tabs });
  await act(async () => {
    await picked;
  });
  return nameDesign;
}

describe('chooseTemplate names the site', () => {
  it('after the template, while its name is still a default one', async () => {
    expect(await pick('wireframe-portfolio', UNTITLED_DESIGN_NAME)).toHaveBeenCalledWith(
      'Untitled Portfolio',
    );
    // A site made by /new ("Untitled Blog") is a default name too, and so is one copied in from livedesign.
    expect(await pick('wireframe-website', 'Untitled Blog')).toHaveBeenCalledWith(
      'Untitled Product Site',
    );
    expect(await pick('wireframe-blog', 'Untitled design')).toHaveBeenCalledWith('Untitled Blog');
  });

  it('names nothing when the template landed nothing (the tab gained work while it loaded)', async () => {
    expect(
      await pick('wireframe-portfolio', UNTITLED_DESIGN_NAME, 't1', true),
    ).not.toHaveBeenCalled();
  });

  it('keeps a name someone gave it', async () => {
    expect(await pick('wireframe-portfolio', 'Harbour Bakery')).not.toHaveBeenCalled();
  });

  it("leaves the site's name to its first tab", async () => {
    expect(await pick('wireframe-portfolio', UNTITLED_DESIGN_NAME, 't2')).not.toHaveBeenCalled();
  });

  it('does nothing when the name would not change', async () => {
    expect(await pick('wireframe-portfolio', 'Untitled Portfolio')).not.toHaveBeenCalled();
  });
});
