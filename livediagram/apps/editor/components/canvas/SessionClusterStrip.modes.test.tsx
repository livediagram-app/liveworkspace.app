// @vitest-environment jsdom
// Timer, Vote and Poll per mode (docs/specs/012-collaboration/session-tools.md "The Session strip"; workshop-mode.md
// "The Session strip per mode"; Work Tracker 1843): Workshop starts them pinned; Diagram offers them in Tools unpinned,
// and pinned there they open as in Workshop; Diagram's pins and Workshop's stay apart; Draw offers none.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDialogSlot } from '@liveworkspace/ui';
import { ChromeToolsMenu } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import {
  __resetPinnedToolsHost,
  usePublishPinnedTools,
} from '@liveworkspace/workbench/components/chrome/pinned-tools-host';
import { PinnedToolsStrip } from '@liveworkspace/workbench/components/chrome/PinnedToolsStrip';
import {
  __resetToolsBarStore,
  usePublishToolsMode,
} from '@liveworkspace/workbench/components/chrome/tools-bar-store';
import { readPinnedTools } from '@liveworkspace/workbench/components/chrome/tool-pins';
import {
  ToolViewPortal,
  __resetToolViews,
} from '@liveworkspace/workbench/components/chrome/tool-view-portal';
import { sessionStripTools, usePublishSessionTools } from './SessionClusterStrip';

type Prefs = { pinnedTools?: unknown };
let stored: Prefs = {};
let rerender: (() => void) | null = null;
const read = () => stored;
const write = (prefs: Prefs) => {
  stored = prefs;
  rerender?.();
};

beforeEach(() => {
  stored = {};
});
afterEach(() => {
  cleanup();
  resetDialogSlot();
  __resetToolsBarStore();
  __resetPinnedToolsHost();
  __resetToolViews();
  rerender = null;
});

// The corner cluster's wiring (CanvasCornerCluster): the mode, the session tools the mode offers, the pinned bar; and
// Tools, as the footer draws it.
function Editor({ mode, onToggle }: { mode: string; onToggle: (s: string) => void }) {
  usePublishToolsMode(mode);
  usePublishPinnedTools({ pins: stored.pinnedTools, read, write, ownerId: 'u1' });
  const tools = sessionStripTools(mode);
  usePublishSessionTools(
    tools
      ? {
          timer: null,
          voteRunning: false,
          pollRunning: false,
          // Alone on the canvas: no one else is needed to start a tool.
          canStart: true,
          offersTimer: tools.timer,
          offersPoll: tools.poll,
          pinnedByDefault: tools.pinned,
        }
      : null,
  );
  return (
    <>
      {/* Tools adds the door's tools to its own. */}
      <ChromeToolsMenu items={[]} app="livediagram" />
      <PinnedToolsStrip />
      {/* Each tool's body, drawn inside Tools as the canvas chrome draws it: opening one says which. */}
      {(['session-timer', 'session-vote', 'session-poll'] as const).map((id) => (
        <ToolViewPortal key={id} id={id} onOpen={() => onToggle(id)}>
          {() => <p>{id} body</p>}
        </ToolViewPortal>
      ))}
    </>
  );
}

function mount(mode: string) {
  const onToggle = vi.fn();
  let current = mode;
  const r = render(<Editor mode={mode} onToggle={onToggle} />);
  rerender = () => r.rerender(<Editor mode={current} onToggle={onToggle} />);
  return {
    onToggle,
    switchTo: (next: string) => {
      current = next;
      r.rerender(<Editor mode={next} onToggle={onToggle} />);
    },
  };
}

const bar = () =>
  [...document.querySelectorAll('[data-pinned-tool]')].map((n) =>
    n.getAttribute('data-pinned-tool'),
  );
const openTools = () => fireEvent.click(screen.getByRole('button', { name: 'Tools' }));

describe('the session tools per mode', () => {
  it('starts Timer, Vote and Poll pinned in Workshop', () => {
    mount('workshop');
    expect(bar()).toEqual(['session-timer', 'session-vote', 'session-poll']);
  });

  it('offers them in Diagram’s Tools, not pinned', async () => {
    mount('diagram');
    expect(bar()).toEqual([]);
    openTools();
    for (const name of ['Timer', 'Vote', 'Poll'])
      expect(await screen.findByRole('button', { name: `Pin ${name}` })).toBeTruthy();
  });

  it('opens a Diagram tool from Tools, alone on the canvas, as Workshop does', async () => {
    const { onToggle } = mount('diagram');
    openTools();
    fireEvent.click(await screen.findByRole('button', { name: 'Vote' }));
    await waitFor(() => expect(onToggle).toHaveBeenCalledWith('session-vote'));
  });

  it('pinned in Diagram, a tool shows and opens from the bar, leaving Workshop’s pins as they were', async () => {
    const { onToggle, switchTo } = mount('diagram');
    openTools();
    fireEvent.click(await screen.findByRole('button', { name: 'Pin Vote' }));
    expect(bar()).toEqual(['session-vote']);
    expect(readPinnedTools(stored.pinnedTools)).toEqual({
      diagram: { on: ['session-vote'], off: [] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Start a Vote' }));
    await waitFor(() => expect(onToggle).toHaveBeenCalledWith('session-vote'));
    switchTo('workshop');
    expect(bar()).toEqual(['session-timer', 'session-vote', 'session-poll']);
    switchTo('diagram');
    expect(bar()).toEqual(['session-vote']);
  });

  it('unpinning in Workshop leaves Diagram’s alone', async () => {
    const { switchTo } = mount('workshop');
    openTools();
    fireEvent.click(await screen.findByRole('button', { name: 'Unpin Timer' }));
    expect(bar()).toEqual(['session-vote', 'session-poll']);
    switchTo('diagram');
    expect(bar()).toEqual([]);
    expect(readPinnedTools(stored.pinnedTools)).toEqual({
      workshop: { on: [], off: ['session-timer'] },
    });
  });

  it('offers none in Draw, a pin kept for when they are offered again', () => {
    stored = { pinnedTools: { draw: { on: ['session-timer'], off: [] } } };
    mount('draw');
    expect(bar()).toEqual([]);
  });
});
