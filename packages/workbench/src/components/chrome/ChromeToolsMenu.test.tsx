// @vitest-environment jsdom
// A tool opened inside the footer's Tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Opening a tool
// inside Tools"; blueprint FM6 to FM9): the band naming the tool with its back button, Back and Escape a level at a
// time, focus in and back to the row, the live region, the width a tool's dialog asks for, an ask from elsewhere, and a tool that leaves for
// the whole window.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useCallback, useEffect, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DialogHeader,
  leaveToolsWithDialog,
  resetDialogSlot,
  useDialogDismiss,
} from '@liveworkspace/ui';
import { Dialog } from '../dialogs/Dialog';

import {
  ChromeToolsMenu,
  TOOLS_WIDTH_PX,
  type ChromeToolsItem,
  type ToolViewContext,
} from './ChromeToolsMenu';
import { requestToolsView } from './tools-door';

afterEach(() => {
  cleanup();
  resetDialogSlot();
});

const glyph = <svg />;

// A tool that opens a dialog, as History and Automations do: drawn inside Tools by the dialog slot.
function DialogTool({
  size = 'md',
  onLeave,
}: {
  size?: 'md' | 'lg' | '3xl';
  onLeave?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const item: ChromeToolsItem = {
    id: 'notes',
    group: 'versions',
    label: 'Notes',
    description: 'Notes on the item.',
    icon: glyph,
    inPlace: true,
    onSelect: () => setOpen(true),
  };
  const search: ChromeToolsItem = {
    id: 'search',
    group: 'find',
    label: 'Search',
    description: 'Find anything.',
    icon: glyph,
    onSelect: vi.fn(),
  };
  const walk: ChromeToolsItem = {
    id: 'walk',
    group: 'collaborate',
    label: 'Walk',
    description: 'A view of its own.',
    icon: glyph,
    view: ({ back }) => (
      <button type="button" onClick={back}>
        Done Walking
      </button>
    ),
    onSelect: vi.fn(),
  };
  return (
    <>
      <ChromeToolsMenu app="livediagram" items={[search, item, walk]} />
      {open ? (
        <Dialog open onClose={() => setOpen(false)} ariaLabel="Notes" size={size}>
          <DialogHeader title="Notes" subtitle="What was said." />
          <p>Note body</p>
          <button type="button" onClick={() => setOpen(false)}>
            Cancel Notes
          </button>
          {onLeave ? <Leave onLeave={() => setOpen(false)} then={onLeave} /> : null}
        </Dialog>
      ) : null}
    </>
  );
}

function Leave({ onLeave, then }: { onLeave: () => void; then: () => void }) {
  const dismiss = useDialogDismiss();
  return (
    <button
      type="button"
      onClick={() => {
        leaveToolsWithDialog();
        dismiss(() => {
          onLeave();
          then();
        });
      }}
    >
      Leave For The Window
    </button>
  );
}

const tools = () => screen.getByRole('button', { name: /^Tools/ });
const popover = () => screen.queryByRole('dialog', { name: /^Tools/ });
const live = () => document.querySelector('[data-tools-live]')!.textContent;
const headerBack = () => document.querySelector<HTMLElement>('[data-dialog-hero-back]');
const bandTitle = () => document.querySelector('[data-dialog-hero] h2')!.textContent;
const bandLine = () => document.querySelector('[data-dialog-hero-subtitle]')!.textContent;

async function openNotes() {
  fireEvent.click(tools());
  fireEvent.click(document.querySelector<HTMLElement>('[data-tools-item="notes"]')!);
  await screen.findByText('Note body');
}

describe('a tool inside Tools', () => {
  it('draws its dialog in place under the band, without its own title band or close', async () => {
    render(<DialogTool />);
    await openNotes();
    expect(popover()!.getAttribute('aria-label')).toBe('Tools, Notes');
    const region = screen.getByRole('region', { name: 'Notes' });
    expect(popover()!.contains(region)).toBe(true);
    expect(document.querySelector('[data-dialog-backdrop]')).toBeNull();
    // No breadcrumb row: the band names the tool, its line the row's, its title mark the way back.
    expect(within(popover()!).queryByText('Tools')).toBeNull();
    expect(bandTitle()).toBe('Notes');
    expect(bandLine()).toBe('Notes on the item.');
    expect(document.querySelector('[data-dialog-hero-mark]')).toBeNull();
    expect(headerBack()!.getAttribute('aria-label')).toBe('Back to Tools');
    // The dialog's own line goes: the band carries the row's.
    expect(screen.queryByText('What was said.')).toBeNull();
    expect(live()).toBe('Notes');
  });

  it('heads the list with Tools, its mark and its line, and no back button', () => {
    render(<DialogTool />);
    fireEvent.click(tools());
    expect(bandTitle()).toBe('Tools');
    expect(bandLine()).toBe('Powerful tools to customise your experience.');
    expect(document.querySelector('[data-dialog-hero-mark="tools"]')).not.toBeNull();
    expect(headerBack()).toBeNull();
  });

  it('gives an icon no hover card or tooltip, its full name and line its accessible ones', async () => {
    vi.useFakeTimers();
    try {
      render(<DialogTool />);
      fireEvent.click(tools());
      const notes = document.querySelector<HTMLElement>('[data-tools-item="notes"]')!;
      expect(notes.getAttribute('aria-label')).toBe('Notes');
      fireEvent.pointerEnter(notes);
      fireEvent.mouseEnter(notes);
      fireEvent.focus(notes);
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.queryByRole('tooltip')).toBeNull();
      expect(notes.getAttribute('title')).toBeNull();
      // Its line stays its description, for a screen reader, without anything shown.
      const line = document.getElementById(notes.getAttribute('aria-describedby')!)!;
      expect(line.textContent).toBe('Notes on the item.');
      expect(line.className).toContain('sr-only');
    } finally {
      vi.useRealTimers();
    }
  });

  it('puts focus on the band’s back button as a tool opens', async () => {
    render(<DialogTool />);
    fireEvent.click(tools());
    fireEvent.click(document.querySelector<HTMLElement>('[data-tools-item="walk"]')!);
    await screen.findByRole('button', { name: 'Done Walking' });
    await waitFor(() => expect(document.activeElement).toBe(headerBack()));
    expect(bandTitle()).toBe('Walk');
  });

  it('goes back to the list by the band’s back button, its focus on the row, the band restored', async () => {
    render(<DialogTool />);
    await openNotes();
    fireEvent.click(screen.getByRole('button', { name: 'Back to Tools' }));
    await waitFor(() => expect(screen.queryByText('Note body')).toBeNull());
    expect(popover()!.getAttribute('aria-label')).toBe('Tools');
    await waitFor(() =>
      expect(document.activeElement?.getAttribute('data-tools-item')).toBe('notes'),
    );
    expect(live()).toBe('Tools');
    expect(bandTitle()).toBe('Tools');
    expect(headerBack()).toBeNull();
  });

  it('goes back when the tool closes itself', async () => {
    render(<DialogTool />);
    await openNotes();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel Notes' }));
    await waitFor(() => expect(popover()!.getAttribute('aria-label')).toBe('Tools'));
  });

  it('steps back a level on Escape, then closes from the list', async () => {
    render(<DialogTool />);
    await openNotes();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(popover()!.getAttribute('aria-label')).toBe('Tools'));
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(popover()).toBeNull());
  });

  it('leaves Escape to a part of the tool that keeps it', async () => {
    function Keeps() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <ChromeToolsMenu
            app="livediagram"
            items={[
              {
                id: 'k',
                group: 'versions',
                label: 'Keeps',
                description: 'x',
                icon: glyph,
                inPlace: true,
                onSelect: () => setOpen(true),
              },
            ]}
          />
          {open ? (
            <Dialog open onClose={() => setOpen(false)} ariaLabel="Keeps">
              <div data-keeps-escape="">
                <button type="button">Cancel This</button>
              </div>
            </Dialog>
          ) : null}
        </>
      );
    }
    render(<Keeps />);
    fireEvent.click(tools());
    fireEvent.click(document.querySelector<HTMLElement>('[data-tools-item="k"]')!);
    const inner = await screen.findByRole('button', { name: 'Cancel This' });
    inner.focus();
    fireEvent.keyDown(inner, { key: 'Escape' });
    expect(popover()!.getAttribute('aria-label')).toBe('Tools, Keeps');
  });

  it('leaves Escape to a listening microphone in the tool (voice-input.md "Stopping")', async () => {
    const listening: ChromeToolsItem = {
      id: 'ask',
      group: 'find',
      label: 'Ask',
      description: 'x',
      icon: glyph,
      view: () => (
        <button type="button" data-voice-input="" aria-pressed="true" aria-label="Stop Speaking" />
      ),
      onSelect: vi.fn(),
    };
    render(<ChromeToolsMenu app="livediagram" items={[listening]} />);
    fireEvent.click(tools());
    fireEvent.click(document.querySelector<HTMLElement>('[data-tools-item="ask"]')!);
    const mic = await screen.findByRole('button', { name: 'Stop Speaking' });
    fireEvent.keyDown(mic, { key: 'Escape' });
    expect(popover()!.getAttribute('aria-label')).toBe('Tools, Ask');
    mic.setAttribute('aria-pressed', 'false');
    fireEvent.keyDown(mic, { key: 'Escape' });
    await waitFor(() => expect(popover()!.getAttribute('aria-label')).toBe('Tools'));
  });

  it('closes Tools from any level with its close', async () => {
    render(<DialogTool />);
    await openNotes();
    // The band's corner close is the one close.
    expect(within(popover()!).getAllByRole('button', { name: /close/i })).toHaveLength(1);
    fireEvent.click(within(popover()!).getByRole('button', { name: /close/i }));
    await waitFor(() => expect(popover()).toBeNull());
    expect(screen.queryByText('Note body')).toBeNull();
  });

  it('keeps 480px for every dialog, so the popover sides never move', async () => {
    const { unmount } = render(<DialogTool />);
    await openNotes();
    expect(popover()!.style.width).toContain(String(TOOLS_WIDTH_PX));
    unmount();
    resetDialogSlot();
    render(<DialogTool size="lg" />);
    await openNotes();
    expect(popover()!.style.width).toContain(String(TOOLS_WIDTH_PX));
  });

  it('closes Tools with a tool that leaves for the whole window', async () => {
    const then = vi.fn();
    render(<DialogTool onLeave={then} />);
    await openNotes();
    fireEvent.click(screen.getByRole('button', { name: 'Leave For The Window' }));
    expect(then).toHaveBeenCalledOnce();
    await waitFor(() => expect(popover()).toBeNull());
  });

  it('draws a tool with a view of its own, at the same width, and its own way back', async () => {
    render(<DialogTool />);
    fireEvent.click(tools());
    fireEvent.click(document.querySelector<HTMLElement>('[data-tools-item="walk"]')!);
    expect(popover()!.getAttribute('aria-label')).toBe('Tools, Walk');
    expect(popover()!.style.width).toContain(String(TOOLS_WIDTH_PX));
    fireEvent.click(screen.getByRole('button', { name: 'Done Walking' }));
    expect(popover()!.getAttribute('aria-label')).toBe('Tools');
  });

  // Walkthroughs for a guest: a view while its list is read, then the sign-in gate (in place, no view) once it says
  // there is nothing to play. An open view whose row turns into one with nothing to draw goes back to the list, never
  // an empty pane under the tool's band.
  it('goes back to the list when the open row loses its view', () => {
    function Gated() {
      const [gated, setGated] = useState(false);
      const walk: ChromeToolsItem = gated
        ? {
            id: 'walk',
            group: 'collaborate',
            label: 'Walk',
            description: 'Sign in to record.',
            icon: glyph,
            inPlace: true,
            onSelect: vi.fn(),
          }
        : {
            id: 'walk',
            group: 'collaborate',
            label: 'Walk',
            description: 'Reading.',
            icon: glyph,
            view: () => <p>Reading the list</p>,
            onSelect: vi.fn(),
          };
      return (
        <>
          <ChromeToolsMenu app="livediagram" items={[walk]} />
          <button type="button" onClick={() => setGated(true)}>
            Gate It
          </button>
        </>
      );
    }
    render(<Gated />);
    fireEvent.click(tools());
    fireEvent.click(document.querySelector<HTMLElement>('[data-tools-item="walk"]')!);
    expect(screen.getByText('Reading the list')).toBeTruthy();
    fireEvent.click(screen.getByText('Gate It'));
    expect(popover()!.getAttribute('aria-label')).toBe('Tools');
    expect(document.querySelector('[data-tools-item="walk"]')).not.toBeNull();
  });

  // footer-tools-menu.md "Stepping aside" (Work Tracker 1287): a tool picking on the canvas from its own bar.
  it('steps out of sight for a tool marked stepAside, staying open, and back when the mark clears', () => {
    function Picker() {
      const [aside, setAside] = useState(false);
      const pick: ChromeToolsItem = {
        id: 'pick',
        group: 'collaborate',
        label: 'Pick',
        description: 'Picks on the canvas.',
        icon: glyph,
        stepAside: aside,
        view: () => <p>Pick view</p>,
        onSelect: vi.fn(),
      };
      return (
        <>
          <ChromeToolsMenu app="livediagram" items={[pick]} />
          <button type="button" onClick={() => setAside((a) => !a)}>
            Toggle Aside
          </button>
        </>
      );
    }
    render(<Picker />);
    fireEvent.click(tools());
    fireEvent.click(document.querySelector<HTMLElement>('[data-tools-item="pick"]')!);
    expect(popover()!.hasAttribute('data-stepped-aside')).toBe(false);
    fireEvent.click(screen.getByText('Toggle Aside'));
    expect(popover()!.hasAttribute('data-stepped-aside')).toBe(true);
    // A press anywhere while aside keeps it open, its view kept.
    fireEvent.pointerDown(document.body);
    fireEvent.mouseDown(document.body);
    expect(popover()).not.toBeNull();
    expect(screen.getByText('Pick view')).toBeTruthy();
    // Escape is left to the tool (its picking ends on it): Tools neither steps back nor closes.
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByText('Pick view')).toBeTruthy();
    fireEvent.click(screen.getByText('Toggle Aside'));
    expect(popover()!.hasAttribute('data-stepped-aside')).toBe(false);
  });

  it('closes Tools for a row that is not in place (Search)', () => {
    render(<DialogTool />);
    fireEvent.click(tools());
    fireEvent.click(document.querySelector<HTMLElement>('[data-tools-item="search"]')!);
    expect(popover()).toBeNull();
  });

  it('opens at a tool asked for from elsewhere', async () => {
    render(<DialogTool />);
    await act(async () => requestToolsView('notes'));
    expect(await screen.findByText('Note body')).toBeTruthy();
    expect(popover()!.getAttribute('aria-label')).toBe('Tools, Notes');
  });

  it('drops an ask gone stale', async () => {
    render(<DialogTool />);
    await act(async () => requestToolsView('notes', Date.now() - 60_000));
    expect(popover()).toBeNull();
  });

  it('goes back to the list when a dialog never arrives', async () => {
    vi.useFakeTimers();
    try {
      render(
        <ChromeToolsMenu
          app="livediagram"
          items={[
            {
              id: 'slow',
              group: 'versions',
              label: 'Slow',
              description: 'x',
              icon: glyph,
              inPlace: true,
              onSelect: () => {},
            },
          ]}
        />,
      );
      fireEvent.click(tools());
      fireEvent.click(document.querySelector<HTMLElement>('[data-tools-item="slow"]')!);
      expect(screen.getByRole('status', { name: 'Loading Slow' })).toBeTruthy();
      act(() => {
        vi.advanceTimersByTime(10_000);
      });
      expect(popover()!.getAttribute('aria-label')).toBe('Tools');
    } finally {
      vi.useRealTimers();
    }
  });
});

// footer-tools-menu.md "What it holds": the home screen, every tool in one grid of icons, Find's first.
describe('the home screen', () => {
  const tool = (id: string, group: ChromeToolsItem['group'], label: string, extra = {}) =>
    ({
      id,
      group,
      label,
      description: `${label} line.`,
      icon: glyph,
      onSelect: vi.fn(),
      ...extra,
    }) as ChromeToolsItem;
  const items = [
    tool('search', 'find', 'Search…'),
    tool('ask', 'find', 'Ask AI'),
    tool('history', 'versions', 'History'),
    tool('auto', 'automate', 'Automations…'),
    tool('cal', 'collaborate', 'Subscribe to Calendar', { shortLabel: 'Calendar' }),
    tool('meet', 'collaborate', 'Meetings'),
    tool('walk', 'collaborate', 'Walkthroughs'),
    tool('road', 'collaborate', 'Publish Roadmap…', { badges: ['Sign In'] }),
  ];
  const ids = (sel: string) =>
    [...document.querySelectorAll(`${sel} [data-tools-item]`)].map((n) =>
      n.getAttribute('data-tools-item'),
    );

  it('lays every tool out in one grid in the groups’ order, named short and in full', () => {
    render(<ChromeToolsMenu app="livediagram" items={items} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tools' }));
    expect(document.querySelector('[data-tools-dock]')).toBeNull();
    expect(ids('[data-tools-grid]')).toEqual([
      'search',
      'ask',
      'auto',
      'cal',
      'meet',
      'walk',
      'road',
      'history',
    ]);
    const cal = document.querySelector('[data-tools-item="cal"]')!;
    expect(cal.textContent).toBe('Calendar');
    expect(cal.getAttribute('aria-label')).toBe('Subscribe to Calendar');
    expect(document.querySelector('[data-tools-item="auto"]')!.textContent).toBe('Automations…');
    // What a tool needs first is not drawn on its icon nor in its name: opening it says so.
    const road = document.querySelector('[data-tools-item="road"]')!;
    expect(road.getAttribute('aria-label')).toBe('Publish Roadmap…');
    expect(road.querySelector('[data-tools-badge]')).toBeNull();
    // Find's tools are named under their icons like the rest.
    expect(document.querySelector('[data-tools-item="search"]')!.textContent).toBe('Search…');
  });

  it('walks the icons as a grid', () => {
    render(<ChromeToolsMenu app="livediagram" items={items} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tools' }));
    const at = (id: string) => document.querySelector<HTMLElement>(`[data-tools-item="${id}"]`)!;
    const key = (k: string) => fireEvent.keyDown(document.activeElement!, { key: k });
    const focused = () => document.activeElement?.getAttribute('data-tools-item');
    at('auto').focus();
    key('ArrowRight');
    expect(focused()).toBe('cal');
    // Each category its own rows of four: search ask / auto / cal meet walk road / history.
    key('ArrowDown');
    expect(focused()).toBe('history');
    key('ArrowDown');
    expect(focused()).toBe('history');
    key('ArrowUp');
    expect(focused()).toBe('cal');
    key('ArrowUp');
    expect(focused()).toBe('auto');
    key('End');
    expect(focused()).toBe('history');
    key('Home');
    expect(focused()).toBe('search');
  });

  it('shows Find alone as a grid of one', () => {
    render(<ChromeToolsMenu app="livediagram" items={[tool('search', 'find', 'Search…')]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tools' }));
    expect(ids('[data-tools-grid]')).toEqual(['search']);
  });
});

// A tool that opens a level of its own (Meetings' meeting): the band's back button and Escape step out of it first
// (footer-tools-menu.md "A level inside a tool", Work Tracker 1670).
type Nest = ToolViewContext['nest'];

function NestingTool() {
  const item: ChromeToolsItem = {
    id: 'meets',
    group: 'collaborate',
    label: 'Meets',
    description: 'Calls about it.',
    icon: glyph,
    onSelect: vi.fn(),
    view: ({ nest }) => <Nesting nest={nest} />,
  };
  return <ChromeToolsMenu app="livediagram" items={[item]} />;
}

function Nesting({ nest }: { nest: Nest }) {
  const [inner, setInner] = useState(false);
  const onBack = useCallback(() => setInner(false), []);
  return inner ? (
    <NestedLevel nest={nest} onBack={onBack} />
  ) : (
    <button type="button" onClick={() => setInner(true)}>
      Open One
    </button>
  );
}

function NestedLevel({ nest, onBack }: { nest: Nest; onBack: () => void }) {
  useEffect(() => {
    nest({ back: onBack });
    return () => nest(null);
  }, [nest, onBack]);
  return <p>Inner level</p>;
}

describe('a level inside a tool', () => {
  async function openInner() {
    fireEvent.click(tools());
    fireEvent.click(document.querySelector<HTMLElement>('[data-tools-item="meets"]')!);
    fireEvent.click(await screen.findByRole('button', { name: 'Open One' }));
    await screen.findByText('Inner level');
    await waitFor(() => expect(headerBack()!.getAttribute('aria-label')).toBe('Back to Meets'));
  }

  it('names the band’s back for the tool and steps out of the level first', async () => {
    render(<NestingTool />);
    await openInner();
    fireEvent.click(headerBack()!);
    expect(await screen.findByRole('button', { name: 'Open One' })).toBeTruthy();
    expect(popover()!.getAttribute('aria-label')).toBe('Tools, Meets');
    await waitFor(() => expect(headerBack()!.getAttribute('aria-label')).toBe('Back to Tools'));
    fireEvent.click(headerBack()!);
    await waitFor(() => expect(popover()!.getAttribute('aria-label')).toBe('Tools'));
  });

  it('steps out of the level on Escape, then to the list', async () => {
    render(<NestingTool />);
    await openInner();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(await screen.findByRole('button', { name: 'Open One' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(popover()!.getAttribute('aria-label')).toBe('Tools'));
  });
});

// footer-tools-menu.md "Opens at its final size" (Work Tracker 1959): opened straight at a tool whose body is still
// arriving (a pinned Layers' first open), Tools stays out of sight until the body draws, so it never shows the skeleton's
// height and then shrinks to the tool's.
describe('opening straight at a tool', () => {
  function Lazy({ ready }: { ready: boolean }) {
    return ready ? (
      <p>Layers body</p>
    ) : (
      <div role="status" aria-busy="true" aria-label="Loading Layers" />
    );
  }
  const layers = (ready: boolean): ChromeToolsItem => ({
    id: 'layers',
    group: 'canvas',
    label: 'Layers',
    description: 'Layers line.',
    icon: glyph,
    onSelect: () => {},
    view: () => <Lazy ready={ready} />,
  });

  it('holds Tools out of sight while the tool’s skeleton shows, then shows it at the tool with focus in', async () => {
    const { rerender } = render(<ChromeToolsMenu app="livediagram" items={[layers(false)]} />);
    await act(async () => requestToolsView('layers'));
    await waitFor(() => expect(popover()).not.toBeNull());
    expect(popover()!.hasAttribute('data-stepped-aside')).toBe(true);
    rerender(<ChromeToolsMenu app="livediagram" items={[layers(true)]} />);
    await waitFor(() => expect(popover()!.hasAttribute('data-stepped-aside')).toBe(false));
    expect(screen.getByText('Layers body')).toBeTruthy();
    expect(document.activeElement).toBe(headerBack());
  });

  it('shows a tool whose body is already in from its first frame', async () => {
    render(<ChromeToolsMenu app="livediagram" items={[layers(true)]} />);
    await act(async () => requestToolsView('layers'));
    await waitFor(() => expect(popover()).not.toBeNull());
    expect(popover()!.hasAttribute('data-stepped-aside')).toBe(false);
    expect(screen.getByText('Layers body')).toBeTruthy();
  });

  it('never holds the list', () => {
    render(<ChromeToolsMenu app="livediagram" items={[layers(false)]} />);
    fireEvent.click(tools());
    expect(popover()!.hasAttribute('data-stepped-aside')).toBe(false);
  });
});
