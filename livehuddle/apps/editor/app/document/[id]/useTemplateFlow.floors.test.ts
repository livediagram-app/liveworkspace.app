// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livehuddle/document';
import type { TemplateKind } from '@livehuddle/templates';
import { useTemplateFlow } from './useTemplateFlow';

// docs/specs/007-editor/templates-by-mode.md "A template with floors": picked on Start a Space, a building lands on the
// empty tab and its other floors arrive as new tabs straight after it, each marked loaded, in one commit.

// `live` is the tabs as the commit finds them, when they moved on from what the start saw.
async function pick(
  kind: TemplateKind,
  start: Tab[],
  live: Tab[] = start,
  opts: { behindMeeting?: boolean } = {},
  documentName = 'Untitled Space',
) {
  let tabs = live;
  const commits = vi.fn();
  const markTabLoaded = vi.fn();
  const nameDocument = vi.fn();
  const requestFit = vi.fn();
  const { result, rerender } = renderHook(
    ({ shown }: { shown: Tab[] }) =>
      useTemplateFlow({
        activeId: 't1',
        tabs: shown,
        selfParticipant: { id: 'me', name: 'Me', color: '#000' } as never,
        documentName,
        nameDocument,
        getViewportCenter: () => ({ x: 0, y: 0 }),
        commitTabs: (update) => {
          commits();
          tabs = update(tabs);
        },
        confirmName: vi.fn(),
        setSelectedId: vi.fn(),
        setEditingId: vi.fn(),
        setSelfParticipant: vi.fn(),
        setIdentityPromptOpen: vi.fn(),
        requestFit,
        putToolDown: vi.fn(),
        markTabLoaded,
      }),
    { initialProps: { shown: start } },
  );
  // The pick starts on the tabs the start saw; by the time its builders have loaded the editor holds `tabs`.
  let picked: Promise<void> | undefined;
  act(() => {
    picked = result.current.chooseTemplate(kind, opts);
  });
  rerender({ shown: tabs });
  await act(async () => {
    await picked;
  });
  return { tabs, commits, markTabLoaded, nameDocument, requestFit };
}

const empty = (id: string, name: string): Tab => ({ id, name, elements: [] });

describe('chooseTemplate and a template with floors', () => {
  it('adds the Hotel and Suites floors after the picked tab, named and loaded, in one commit', async () => {
    const { tabs, commits, markTabLoaded } = await pick('hotel-and-suites', [
      empty('t1', 'Tab 1'),
      empty('t2', 'Notes'),
    ]);
    expect(tabs.map((t) => t.name)).toEqual(['Lobby', 'Suites', 'Rooftop', 'Notes']);
    expect(tabs[1]!.backgroundPattern).toBe('carpet');
    expect(tabs[2]!.backgroundPattern).toBe('deck');
    expect(tabs.every((t, i) => i === 3 || t.elements.length > 0)).toBe(true);
    expect(commits).toHaveBeenCalledOnce();
    expect(markTabLoaded.mock.calls.map((call) => String(call[0]))).toEqual([
      tabs[1]!.id,
      tabs[2]!.id,
    ]);
  });

  it('adds no tab for a template on one tab', async () => {
    const { tabs, markTabLoaded } = await pick('team-pod', [empty('t1', 'Tab 1')]);
    expect(tabs).toHaveLength(1);
    expect(markTabLoaded).not.toHaveBeenCalled();
  });

  // docs/specs/012-collaboration/meetings.md "The room behind it": the room is not what a Meeting is about, so
  // the start's Meeting is named as every new one is.
  it('names a Space Untitled Meeting for the room behind a Meeting, never after the room', async () => {
    const start = [empty('t1', 'Tab 1')];
    expect((await pick('team-pod', start)).nameDocument).toHaveBeenCalledWith('Untitled Team Pod');
    const room = await pick('team-pod', start, start, { behindMeeting: true });
    expect(room.nameDocument.mock.calls).toEqual([['Untitled Meeting']]);
    expect(room.tabs[0]!.elements.length).toBeGreaterThan(1);
    // A name someone gave it stays.
    const named = await pick('team-pod', start, start, { behindMeeting: true }, 'Stand-up');
    expect(named.nameDocument).not.toHaveBeenCalled();
    // Undone back to its start, it takes the next pick's name.
    const again = await pick('team-pod', start, start, {}, 'Untitled Meeting');
    expect(again.nameDocument).toHaveBeenCalledWith('Untitled Team Pod');
  });

  it('adds no floor when the tab gained work before the builders loaded', async () => {
    const busy: Tab = {
      id: 't1',
      name: 'Tab 1',
      elements: [
        { id: 'x', type: 'text', x: 0, y: 0, width: 10, height: 10, label: 'hi' } as never,
      ],
    };
    const { tabs } = await pick('coworking-tower', [busy]);
    expect(tabs).toEqual([busy]);
  });

  it('names and frames nothing when the work came while the builders loaded', async () => {
    const busy: Tab = {
      id: 't1',
      name: 'Tab 1',
      elements: [
        { id: 'x', type: 'text', x: 0, y: 0, width: 10, height: 10, label: 'hi' } as never,
      ],
    };
    const { tabs, nameDocument, requestFit } = await pick(
      'coworking-tower',
      [empty('t1', 'Tab 1')],
      [busy],
    );
    expect(tabs).toEqual([busy]);
    expect(nameDocument).not.toHaveBeenCalled();
    expect(requestFit).not.toHaveBeenCalled();
  });
});
