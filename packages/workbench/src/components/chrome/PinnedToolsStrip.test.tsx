// @vitest-environment jsdom
// Pinning a tool (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Pinning a tool"; blueprint FM13; Work
// Tracker 1839): the pin on each Tools icon and the line above them, the pinned bar right of Undo / Redo in the order
// pinned, unpinning from Tools and from the bar (right-click and long press), defaults overridden and staying so, one
// list per mode, tools not offered hidden but kept, the fold into +N, Zen, and a pinned tool opening Tools at itself.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDialogSlot } from '@liveworkspace/ui';

const viewport = vi.hoisted(() => ({ phone: false }));
vi.mock('../../hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => viewport.phone,
}));

import { ChromeToolsMenu, type ChromeToolsItem } from './ChromeToolsMenu';
import { __resetPinnedToolsHost, usePublishPinnedTools } from './pinned-tools-host';
import { PinnedToolsStrip, pinnedRoom, pinnedSlots, pinnedToolsShown } from './PinnedToolsStrip';
import { usePublishToolsItems } from './tools-door';
import { __resetToolsBarStore, usePublishToolsMode } from './tools-bar-store';
import { pinLine } from './ToolPin';

type Prefs = { theme?: string; pinnedTools?: unknown };
// The app's preferences, as its own store keeps them.
let stored: Prefs = {};
const read = () => stored;
const writes: { prefs: Prefs; ownerId: string | null | undefined }[] = [];
let rerender: (() => void) | null = null;
const write = (prefs: Prefs, ownerId?: string | null) => {
  stored = prefs;
  writes.push({ prefs, ownerId });
  rerender?.();
};

beforeEach(() => {
  stored = { theme: 'dark' };
  writes.length = 0;
  viewport.phone = false;
});
afterEach(() => {
  cleanup();
  resetDialogSlot();
  __resetToolsBarStore();
  __resetPinnedToolsHost();
  rerender = null;
});

const glyph = <svg />;
const tool = (
  id: string,
  label: string,
  extra: Partial<ChromeToolsItem> = {},
): ChromeToolsItem => ({
  id,
  group: 'find',
  label,
  description: `${label}, its line.`,
  icon: glyph,
  onSelect: vi.fn(),
  ...extra,
});

function Editor({
  items,
  mode,
  zen = false,
  pins = true,
}: {
  items: ChromeToolsItem[];
  mode?: string;
  zen?: boolean;
  pins?: boolean;
}) {
  return (
    <>
      <ChromeToolsMenu app="livediagram" items={items} />
      {pins ? <Host /> : null}
      <Mode mode={mode} />
      <PinnedToolsStrip zen={zen} />
    </>
  );
}
function Host() {
  usePublishPinnedTools({ pins: stored.pinnedTools, read, write, ownerId: 'u1' });
  return null;
}
function Mode({ mode }: { mode: string | undefined }) {
  usePublishToolsMode(mode);
  return null;
}

function mount(props: Parameters<typeof Editor>[0]) {
  const r = render(<Editor {...props} />);
  let current = props;
  rerender = () => r.rerender(<Editor {...current} />);
  return {
    ...r,
    update: (next: Partial<Parameters<typeof Editor>[0]>) => {
      current = { ...current, ...next };
      r.rerender(<Editor {...current} />);
    },
  };
}

const openTools = () => fireEvent.click(screen.getByRole('button', { name: 'Tools' }));
const bar = () =>
  [...document.querySelectorAll('[data-pinned-tool]')].map((n) =>
    n.getAttribute('data-pinned-tool'),
  );

const search = tool('search', 'Search…');
const ask = tool('ask', 'Ask AI');
const timer = tool('timer', 'Timer', {
  group: 'collaborate',
  pinnedByDefault: true,
  keepInZen: true,
});

describe('the pin in Tools', () => {
  it('offers a pin on every tool, under the line that says what pinning does', async () => {
    mount({ items: [search, ask] });
    openTools();
    expect(await screen.findByText(pinLine('canvas'))).toBeTruthy();
    const pin = await screen.findByRole('button', { name: 'Pin Search' });
    expect(pin.getAttribute('aria-pressed')).toBe('false');
    expect(await screen.findByRole('button', { name: 'Pin Ask AI' })).toBeTruthy();
  });

  it('pins without opening the tool: the pin fills, the bar shows it, and it is said', async () => {
    mount({ items: [search, ask] });
    openTools();
    fireEvent.click(await screen.findByRole('button', { name: 'Pin Search' }));
    expect(search.onSelect).not.toHaveBeenCalled();
    const pinned = await screen.findByRole('button', { name: 'Unpin Search' });
    expect(pinned.getAttribute('aria-pressed')).toBe('true');
    expect(pinned.getAttribute('data-tools-pin')).toBe('on');
    expect(await screen.findByText('Search pinned')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open Search' })).toBeTruthy();
    // Kept in the app's preferences, whole, as the reader.
    expect(writes.at(-1)).toEqual({
      prefs: { theme: 'dark', pinnedTools: { all: { on: ['search'], off: [] } } },
      ownerId: 'u1',
    });
  });

  it('unpins from the pin', async () => {
    stored = { pinnedTools: { all: { on: ['search'], off: [] } } };
    mount({ items: [search, ask] });
    openTools();
    fireEvent.click(await screen.findByRole('button', { name: 'Unpin Search' }));
    expect(await screen.findByRole('button', { name: 'Pin Search' })).toBeTruthy();
    expect(await screen.findByText('Search unpinned')).toBeTruthy();
    expect(bar()).toEqual([]);
  });

  it('draws no pin and no line where nothing offers pins (the Explorer’s bar)', async () => {
    mount({ items: [search], pins: false });
    openTools();
    await screen.findByRole('button', { name: 'Search…' });
    expect(screen.queryByText(pinLine('canvas'))).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pin Search' })).toBeNull();
    expect(bar()).toEqual([]);
  });
});

describe('the pinned bar', () => {
  it('shows the tools in the order pinned', async () => {
    mount({ items: [search, ask] });
    openTools();
    fireEvent.click(await screen.findByRole('button', { name: 'Pin Ask AI' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Pin Search' }));
    await screen.findByRole('button', { name: 'Unpin Search' });
    expect(bar()).toEqual(['ask', 'search']);
  });

  it('opens a tool as Tools does', () => {
    stored = { pinnedTools: { all: { on: ['search'], off: [] } } };
    mount({ items: [search] });
    const button = screen.getByRole('button', { name: 'Open Search' });
    fireEvent.click(button);
    expect(search.onSelect).toHaveBeenCalledWith(button);
  });

  it('opens a tool drawn inside Tools at that tool, hung from its button, and closes it on a second press', async () => {
    const walk = tool('walk', 'Walk', {
      group: 'collaborate',
      view: () => <p>Walking</p>,
    });
    stored = { pinnedTools: { all: { on: ['walk'], off: [] } } };
    mount({ items: [search, walk] });
    const button = screen.getByRole('button', { name: 'Open Walk' });
    await act(async () => fireEvent.click(button));
    expect(await screen.findByText('Walking')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open Walk' }).getAttribute('aria-expanded')).toBe(
      'true',
    );
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Open Walk' })));
    expect(screen.queryByText('Walking')).toBeNull();
  });

  it('keeps Tools hung from the pinned button as the tool redraws it, through start, pause, reset and finish (Work Tracker 1988)', async () => {
    // The Timer's pinned button: its plain icon, then its running clock (another element) once started.
    const timerAt = (state: 'idle' | 'running' | 'paused') =>
      tool('session-timer', 'Timer', {
        group: 'collaborate',
        view: () => <p>Timing</p>,
        pinnedButton: ({ onPress }) =>
          state === 'idle' ? (
            <button type="button" onClick={(e) => onPress(e.currentTarget)}>
              Open Timer
            </button>
          ) : (
            <span>
              <button type="button" onClick={(e) => onPress(e.currentTarget)}>
                {state === 'running' ? 'Timer 4:59' : 'Timer paused'}
              </button>
            </span>
          ),
      });
    stored = { pinnedTools: { all: { on: ['session-timer'], off: [] } } };
    const { update } = mount({ items: [timerAt('idle')] });
    const place = document.querySelector('[data-pinned-tool="session-timer"]');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Open Timer' })));
    expect(await screen.findByText('Timing')).toBeTruthy();
    const toolsButton = screen.getByRole('button', { name: 'Tools' });
    for (const state of ['running', 'paused', 'idle', 'running', 'idle'] as const) {
      await act(async () => update({ items: [timerAt(state)] }));
      // Still open at the Timer, still hung from its place in the bar, never from the Tools button.
      expect(screen.getByText('Timing')).toBeTruthy();
      expect(document.querySelector('[data-pinned-tool="session-timer"]')).toBe(place);
      expect(toolsButton.getAttribute('aria-expanded')).toBe('false');
    }
    // A second press on the redrawn button still closes it: it is the button Tools hangs from.
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Open Timer' })));
    expect(screen.queryByText('Timing')).toBeNull();
  });

  it('keeps Tools on its own button when the tool was opened from Tools, as the pinned button redraws', async () => {
    const timerAt = (running: boolean) =>
      tool('session-timer', 'Timer', {
        group: 'collaborate',
        view: () => <p>Timing</p>,
        pinnedButton: ({ onPress }) =>
          running ? (
            <span>
              <button type="button" onClick={(e) => onPress(e.currentTarget)}>
                Timer 4:59
              </button>
            </span>
          ) : (
            <button type="button" onClick={(e) => onPress(e.currentTarget)}>
              Open Timer
            </button>
          ),
      });
    stored = { pinnedTools: { all: { on: ['session-timer'], off: [] } } };
    const { update } = mount({ items: [timerAt(false)] });
    openTools();
    await act(async () => fireEvent.click(await screen.findByRole('button', { name: 'Timer' })));
    expect(await screen.findByText('Timing')).toBeTruthy();
    await act(async () => update({ items: [timerAt(true)] }));
    expect(screen.getByText('Timing')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tools' }).getAttribute('aria-expanded')).toBe(
      'true',
    );
  });

  it('names its count where Tools shows one', () => {
    const auto = tool('auto', 'Automations', {
      group: 'collaborate',
      count: { value: 3, one: 'rule', many: 'rules' },
    });
    stored = { pinnedTools: { all: { on: ['auto'], off: [] } } };
    mount({ items: [auto] });
    expect(screen.getByRole('button', { name: 'Open Automations, 3 rules' })).toBeTruthy();
  });

  it('draws a tool’s own pinned button, pressed through the tool', () => {
    const vote = tool('vote', 'Vote', {
      pinnedButton: ({ onPress }) => (
        <button type="button" onClick={(e) => onPress(e.currentTarget)}>
          Vote, 2 dots left
        </button>
      ),
    });
    stored = { pinnedTools: { all: { on: ['vote'], off: [] } } };
    mount({ items: [vote] });
    const button = screen.getByRole('button', { name: 'Vote, 2 dots left' });
    fireEvent.click(button);
    expect(vote.onSelect).toHaveBeenCalledWith(button);
  });

  it('unpins from a right-click, which also opens the tool or Tools', async () => {
    stored = { pinnedTools: { all: { on: ['search', 'ask'], off: [] } } };
    mount({ items: [search, ask] });
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Open Search' }));
    const menu = await screen.findByRole('menu');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((r) => r.textContent),
    ).toEqual(['Open Search', 'Unpin Search', 'Choose Pinned Tools…']);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Unpin Search' }));
    expect(bar()).toEqual(['ask']);
    expect(stored.pinnedTools).toEqual({ all: { on: ['ask'], off: [] } });
  });

  it('opens Tools from Choose Pinned Tools…', async () => {
    stored = { pinnedTools: { all: { on: ['search'], off: [] } } };
    mount({ items: [search] });
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Open Search' }));
    await act(async () =>
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Choose Pinned Tools…' })),
    );
    expect(await screen.findByText(pinLine('canvas'))).toBeTruthy();
  });

  it('opens its menu from a long press under a finger', async () => {
    vi.useFakeTimers();
    try {
      stored = { pinnedTools: { all: { on: ['search'], off: [] } } };
      mount({ items: [search] });
      const button = screen.getByRole('button', { name: 'Open Search' });
      fireEvent.pointerDown(button, {
        pointerType: 'touch',
        isPrimary: true,
        clientX: 10,
        clientY: 10,
      });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(screen.getByRole('menuitem', { name: 'Unpin Search' })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('folds past three into +N, whose menu opens the rest', async () => {
    const tools = ['a', 'b', 'c', 'd', 'e'].map((id) => tool(id, id.toUpperCase()));
    stored = { pinnedTools: { all: { on: ['a', 'b', 'c', 'd', 'e'], off: [] } } };
    mount({ items: tools });
    expect(bar()).toEqual(['a', 'b', 'c']);
    fireEvent.click(screen.getByRole('button', { name: '2 more pinned tools' }));
    const menu = await screen.findByRole('menu');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((r) => r.textContent),
    ).toEqual(['D', 'E', 'Choose Pinned Tools…']);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'E' }));
    expect(tools[4]!.onSelect).toHaveBeenCalled();
  });

  it('folds past two on a phone', () => {
    viewport.phone = true;
    const tools = ['a', 'b', 'c', 'd'].map((id) => tool(id, id.toUpperCase()));
    stored = { pinnedTools: { all: { on: ['a', 'b', 'c', 'd'], off: [] } } };
    mount({ items: tools });
    expect(bar()).toEqual(['a', 'b']);
    expect(screen.getByRole('button', { name: '2 more pinned tools' })).toBeTruthy();
  });

  it('shows a single pin past the cap rather than a +1', () => {
    viewport.phone = true;
    const tools = ['a', 'b', 'c'].map((id) => tool(id, id.toUpperCase()));
    stored = { pinnedTools: { all: { on: ['a', 'b', 'c'], off: [] } } };
    mount({ items: tools });
    expect(bar()).toEqual(['a', 'b', 'c']);
    expect(screen.queryByRole('button', { name: /more pinned tool/ })).toBeNull();
  });

  it('keeps only the tools that ask to stay in Zen', () => {
    stored = { pinnedTools: { all: { on: ['search'], off: [] } } };
    mount({ items: [search, timer], zen: true });
    expect(bar()).toEqual(['timer']);
  });

  // Zen hides the footer, and with it Tools: the session tools the cluster publishes through the door stay pinned.
  it('keeps the door’s pinned tools in Zen with no Tools menu drawn', () => {
    const vote = tool('vote', 'Vote', {
      group: 'collaborate',
      pinnedByDefault: true,
      keepInZen: true,
    });
    function Cluster() {
      usePublishToolsItems('session-tools', SESSION);
      return null;
    }
    const SESSION = [timer, vote];
    render(
      <>
        <Host />
        <Cluster />
        <PinnedToolsStrip zen />
      </>,
    );
    expect(bar()).toEqual(['timer', 'vote']);
  });

  it('folds sooner where the cluster gives it fewer buttons on a phone, so its row never wraps', () => {
    viewport.phone = true;
    const tools = ['a', 'b', 'c', 'd'].map((id) => tool(id, id.toUpperCase()));
    stored = { pinnedTools: { all: { on: ['a', 'b', 'c', 'd'], off: [] } } };
    render(
      <>
        <ChromeToolsMenu app="livediagram" items={tools} />
        <Host />
        <PinnedToolsStrip phoneSlots={2} />
      </>,
    );
    expect(bar()).toEqual(['a']);
    expect(screen.getByRole('button', { name: '3 more pinned tools' })).toBeTruthy();
  });
});

describe('defaults, modes and tools not offered', () => {
  it('starts a default tool pinned, and an unpin overrides it for good', async () => {
    const view = mount({ items: [search, timer] });
    expect(bar()).toEqual(['timer']);
    openTools();
    fireEvent.click(await screen.findByRole('button', { name: 'Unpin Timer' }));
    await screen.findByRole('button', { name: 'Pin Timer' });
    expect(bar()).toEqual([]);
    expect(stored.pinnedTools).toEqual({ all: { on: [], off: ['timer'] } });
    view.unmount();
    __resetToolsBarStore();
    mount({ items: [search, timer] });
    expect(bar()).toEqual([]);
  });

  it('keeps each mode’s pins: switching mode shows that mode’s', async () => {
    const view = mount({ items: [search, ask], mode: 'diagram' });
    openTools();
    fireEvent.click(await screen.findByRole('button', { name: 'Pin Search' }));
    await screen.findByRole('button', { name: 'Unpin Search' });
    expect(bar()).toEqual(['search']);
    view.update({ mode: 'workshop' });
    expect(bar()).toEqual([]);
    expect(await screen.findByRole('button', { name: 'Pin Search' })).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Pin Ask AI' }));
    await screen.findByRole('button', { name: 'Unpin Ask AI' });
    view.update({ mode: 'diagram' });
    expect(bar()).toEqual(['search']);
    expect(stored.pinnedTools).toEqual({
      diagram: { on: ['search'], off: [] },
      workshop: { on: ['ask'], off: [] },
    });
  });

  // Work Tracker 1843: a default tool's pin in Tools reads filled from the first open, however late the preferences or
  // the tool itself arrive, as its button in the bar does.
  it('shows a default tool pinned in Tools and the bar alike while the preferences and the tool arrive late', async () => {
    const view = mount({ items: [search], pins: false });
    openTools();
    await screen.findByRole('button', { name: 'Search…' });
    // The tool arrives with Tools open, then the preferences (nothing stored yet), then the stored copy.
    view.update({ items: [search, timer] });
    view.update({ pins: true });
    expect(
      (await screen.findByRole('button', { name: 'Unpin Timer' })).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(bar()).toEqual(['timer']);
    stored = { theme: 'dark', pinnedTools: { all: { on: ['search'], off: [] } } };
    view.update({});
    expect(
      (await screen.findByRole('button', { name: 'Unpin Timer' })).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(bar()).toEqual(['timer', 'search']);
  });

  it('hides a pinned tool this document does not offer, and keeps it pinned', () => {
    stored = { pinnedTools: { all: { on: ['ask', 'search'], off: [] } } };
    const view = mount({ items: [search] });
    expect(bar()).toEqual(['search']);
    view.update({ items: [search, ask] });
    expect(bar()).toEqual(['ask', 'search']);
    expect(writes).toEqual([]);
  });
});

describe('a tool’s rank in its group', () => {
  it('puts Edit with AI (rank 1) after Ask AI in Find, whatever order they come in', async () => {
    const edit = tool('edit-with-ai', 'Edit with AI', { rank: 1 });
    mount({ items: [search, edit, ask] });
    openTools();
    await screen.findByRole('button', { name: 'Edit with AI' });
    expect(
      [...document.querySelectorAll('[data-tools-grid] [data-tools-item]')].map((n) =>
        n.getAttribute('data-tools-item'),
      ),
    ).toEqual(['search', 'ask', 'edit-with-ai']);
  });
});

describe('pinnedSlots', () => {
  it('shows every pin that fits, else one fewer beside the +N', () => {
    expect(pinnedSlots(['a', 'b'], 2)).toEqual(['a', 'b']);
    expect(pinnedSlots(['a', 'b', 'c'], 2)).toEqual(['a']);
    expect(pinnedSlots(['a', 'b', 'c', 'd'], 4)).toEqual(['a', 'b', 'c', 'd']);
    expect(pinnedSlots(['a', 'b', 'c', 'd', 'e'], 4)).toEqual(['a', 'b', 'c']);
    expect(pinnedSlots(['a', 'b'], 1)).toEqual(['a']);
  });
});

describe('pinnedToolsShown', () => {
  it('keeps the offered tools in the bar’s order', () => {
    expect(
      pinnedToolsShown(['ask', 'gone', 'search'], [search, ask], false).map((i) => i.id),
    ).toEqual(['ask', 'search']);
  });
});

// Work Tracker 1845 (footer-tools-menu.md "Many pins fold", "The corner's buttons are tools"): the corner's old buttons
// are default pins, which always show, in the corner's old order, and a stored pin survives new defaults.
describe('the corner’s default pins', () => {
  const corner = (id: string, cornerOrder: number) =>
    tool(id, id.toUpperCase(), { group: 'canvas', pinnedByDefault: true, cornerOrder });

  it('never folds a default pin, on a desktop or a phone', () => {
    const tools = [
      corner('a', 10),
      corner('b', 11),
      corner('c', 12),
      corner('d', 30),
      corner('e', 41),
    ];
    mount({ items: tools });
    expect(bar()).toEqual(['a', 'b', 'c', 'd', 'e']);
    cleanup();
    __resetToolsBarStore();
    viewport.phone = true;
    mount({ items: tools });
    expect(bar()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(screen.queryByRole('button', { name: /more pinned tool/ })).toBeNull();
  });

  it('keeps the defaults in the corner’s old order, whatever order they are offered in', () => {
    mount({ items: [corner('layers', 41), corner('timer', 10), corner('collaborate', 30)] });
    expect(bar()).toEqual(['timer', 'collaborate', 'layers']);
  });

  it('puts a person’s own pins after the defaults, folding only past one more', () => {
    const tools = [
      corner('a', 10),
      corner('b', 11),
      corner('c', 12),
      corner('d', 13),
      tool('x', 'X'),
      tool('y', 'Y'),
    ];
    stored = { pinnedTools: { all: { on: ['x'], off: [] } } };
    const view = mount({ items: tools });
    expect(bar()).toEqual(['a', 'b', 'c', 'd', 'x']);
    view.unmount();
    __resetToolsBarStore();
    stored = { pinnedTools: { all: { on: ['x', 'y'], off: [] } } };
    mount({ items: tools });
    expect(bar()).toEqual(['a', 'b', 'c', 'd']);
    expect(screen.getByRole('button', { name: '2 more pinned tools' })).toBeTruthy();
  });

  it('leaves stored pins as they were when new defaults arrive', () => {
    stored = { pinnedTools: { workshop: { on: ['search'], off: ['timer'] } } };
    mount({ items: [search, timer, corner('layers', 41)], mode: 'workshop' });
    expect(bar()).toEqual(['layers', 'search']);
    expect(writes).toHaveLength(0);
  });
});

describe('pinnedRoom', () => {
  it('grows to hold the leading defaults and one more, never under the slots', () => {
    const d = { pinnedByDefault: true };
    const o = {};
    expect(pinnedRoom([o, o, o, o, o], 4)).toBe(4);
    expect(pinnedRoom([d, d, d, d, d], 4)).toBe(5);
    expect(pinnedRoom([d, d, d, d, d, o], 3)).toBe(6);
    expect(pinnedRoom([d, o, d], 3)).toBe(3);
    expect(pinnedRoom([], 2)).toBe(2);
  });
});

// liveknowledge is the exception (footer-tools-menu.md "liveknowledge is the exception"): an app that turns pins off
// draws no pin, no line and no bar, whatever its preferences hold.
describe('an app without pins', () => {
  function NoPins() {
    usePublishPinnedTools({ pins: stored.pinnedTools, read, write, ownerId: 'u1', pinning: false });
    return null;
  }

  it('draws no pin, no line and no pinned bar', async () => {
    stored = { pinnedTools: { all: { on: ['search'], off: [] } } };
    render(
      <>
        <ChromeToolsMenu app="livediagram" items={[search, timer]} />
        <NoPins />
        <PinnedToolsStrip />
      </>,
    );
    openTools();
    await screen.findByRole('button', { name: 'Search…' });
    expect(screen.queryByRole('button', { name: /^(Pin|Unpin) / })).toBeNull();
    expect(screen.queryByText(pinLine('canvas'))).toBeNull();
    expect(bar()).toEqual([]);
  });
});

// Work Tracker 1845: tools that shared one frame with no dividers (livedesign's page tools) keep none in the bar.
describe('a seam between pinned tools', () => {
  it('draws no hairline between tools that share a seam, and one elsewhere', () => {
    const own = (id: string, seam?: string) =>
      tool(id, id.toUpperCase(), {
        pinnedByDefault: true,
        ...(seam ? { seam } : {}),
        pinnedButton: ({ divided }) => <button type="button" data-divided={String(divided)} />,
      });
    mount({ items: [own('a'), own('b', 'pages'), own('c', 'pages'), own('d')] });
    expect(
      [...document.querySelectorAll('[data-pinned-tool] button')].map((b) =>
        b.getAttribute('data-divided'),
      ),
    ).toEqual(['false', 'true', 'false', 'true']);
  });
});
