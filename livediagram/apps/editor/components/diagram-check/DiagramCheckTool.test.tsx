// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiRefusal } from '@liveworkspace/ask/ai-turns';
import type { CheckFinding, DiagramCheck } from '@livediagram/diagram-lint';
import type { Element, Tab } from '@livediagram/document';

// Diagram Check's view (docs/specs/008-canvas/diagram-check.md "What it shows", "Fixes", "Alt text", "Keyboard and
// screen readers"): the summary or Looks good, rows that select and show what they name, a Fix that is one commit,
// Tidy Up, the folded Suggestions, the arrows between rows, and a description written by hand or with AI.

const tracked = vi.hoisted(() => [] as string[]);
vi.mock('@/lib/telemetry', () => ({ track: (...a: string[]) => tracked.push(a.join('·')) }));
const door = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@liveworkspace/workbench/components/chrome/tools-door', () => ({
  requestToolsView: door.request,
}));
const store = vi.hoisted(() => ({
  value: null as { tabId: string; check: DiagramCheck } | null,
  recheck: vi.fn(),
}));
vi.mock('./diagram-check-store', () => ({
  useDiagramCheck: () => store.value,
  recheckNow: store.recheck,
}));

import {
  CHANGED_NOTICE,
  DiagramCheckTool,
  summaryOf,
  type DiagramCheckActions,
} from './DiagramCheckTool';

const sq = (id: string, x: number, label = id): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: 100,
  height: 50,
  label,
});
const pic = (id: string, alt?: string): Element => ({
  id,
  type: 'image',
  imageId: `img-${id}`,
  x: 0,
  y: 200,
  width: 80,
  height: 80,
  ...(alt ? { alt } : {}),
});

const tab: Tab = {
  id: 't1',
  name: 'Tab',
  elements: [sq('a', 0, 'Orders'), sq('b', 300, 'Payments'), pic('p')],
};

const finding = (over: Partial<CheckFinding>): CheckFinding => ({
  key: 'k',
  severity: 'warning',
  text: 'Orders overlaps Payments.',
  elementIds: ['a', 'b'],
  fix: null,
  ...over,
});

const reroute = finding({
  key: 'reroute',
  text: 'The arrow from Orders to Bus passes behind Payments.',
  elementIds: ['a'],
  fix: { kind: 'edit', action: 'Reroute', line: 'set a line=angled', subject: 'Orders' },
});
const tangle = finding({
  key: 'tangle',
  text: 'Arrows cross each other 7 times, which makes this tab hard to follow.',
  elementIds: ['a', 'b'],
  fix: { kind: 'tidy' },
});
const picture = finding({
  key: 'image-alt:p',
  text: 'A picture has no alt text.',
  elementIds: ['p'],
  alt: { target: 'image', elementId: 'p', current: '' },
});
const describeTab = finding({
  key: 'tab-description',
  severity: 'info',
  text: 'This tab has no description for people using a screen reader.',
  elementIds: [],
  alt: { target: 'tab' },
});
const isolated = finding({
  key: 'isolated',
  severity: 'info',
  text: 'Orders has no arrows to or from it.',
  advice: 'Connect it, or remove it if it is not part of the diagram.',
  elementIds: ['a'],
});

const checkOf = (problems: CheckFinding[], suggestions: CheckFinding[] = [], empty = false) => {
  store.value = { tabId: 't1', check: { empty, problems, suggestions } };
};

function actionsOf(over: Partial<DiagramCheckActions> = {}): DiagramCheckActions {
  return {
    tab,
    blocked: null,
    commitElements: vi.fn(),
    setTabDescription: vi.fn(),
    select: vi.fn(),
    reveal: vi.fn(),
    applyFix: vi.fn(async (t: Tab) => t.elements.map((el) => ({ ...el, id: `${el.id}!` }))),
    writeWithAi: null,
    ...over,
  };
}

beforeEach(() => {
  tracked.length = 0;
  store.value = null;
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('summaryOf', () => {
  it('counts problems and suggestions in words', () => {
    expect(summaryOf({ empty: false, problems: [reroute, tangle], suggestions: [isolated] })).toBe(
      '2 problems, 1 suggestion',
    );
    expect(summaryOf({ empty: false, problems: [reroute], suggestions: [] })).toBe('1 problem');
    expect(summaryOf({ empty: false, problems: [], suggestions: [isolated, describeTab] })).toBe(
      'No problems, 2 suggestions',
    );
  });
});

describe('DiagramCheckTool', () => {
  it('waits for the first check, and asks for one as it opens', () => {
    render(<DiagramCheckTool actions={actionsOf()} />);
    expect(screen.getByText('Checking this tab')).toBeTruthy();
    expect(store.recheck).toHaveBeenCalled();
    expect(tracked).toContain('UI·Opened·DiagramCheck');
  });

  it('reads a check of another tab as not yet checked', () => {
    store.value = { tabId: 'other', check: { empty: false, problems: [reroute], suggestions: [] } };
    render(<DiagramCheckTool actions={actionsOf()} />);
    expect(screen.getByText('Checking this tab')).toBeTruthy();
  });

  it('shows Looks good with a tick on a clean tab, and its suggestions folded', async () => {
    checkOf([], [isolated]);
    render(<DiagramCheckTool actions={actionsOf()} />);
    expect(screen.getByText('Looks good')).toBeTruthy();
    expect(screen.getByText('Nothing on this tab needs fixing. 1 suggestion below.')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Problems' })).toBeNull();
    const toggle = screen.getByRole('button', { name: 'Suggestions (1)' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Orders has no arrows to or from it.')).toBeNull();
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(
      await screen.findByText('Connect it, or remove it if it is not part of the diagram.'),
    ).toBeTruthy();
  });

  it('shows Looks good with no suggestions line on a clean tab with none', () => {
    checkOf([]);
    render(<DiagramCheckTool actions={actionsOf()} />);
    expect(screen.getByText('Nothing on this tab needs fixing.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Suggestions/ })).toBeNull();
  });

  it('says there is nothing to check on an empty tab', () => {
    checkOf([], [], true);
    render(<DiagramCheckTool actions={actionsOf()} />);
    expect(screen.getByText('Nothing to check yet.')).toBeTruthy();
    expect(screen.queryByText('Looks good')).toBeNull();
  });

  it('lists the problems under a spoken summary, each row named by its severity and sentence', () => {
    checkOf([reroute, tangle], [isolated]);
    render(<DiagramCheckTool actions={actionsOf()} />);
    const summary = screen.getByRole('status');
    expect(summary.textContent).toBe('2 problems, 1 suggestion');
    expect(summary.getAttribute('aria-live')).toBe('polite');
    expect(
      screen.getByRole('button', {
        name: 'Problem: The arrow from Orders to Bus passes behind Payments.',
      }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reroute Orders' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open Tidy Up' })).toBeTruthy();
  });

  it('selects what a row names and brings it into view', () => {
    checkOf([finding({ key: 'two', elementIds: ['a', 'b', 'gone'] })]);
    const actions = actionsOf();
    render(<DiagramCheckTool actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Problem: Orders overlaps Payments.' }));
    expect(actions.select).toHaveBeenCalledWith(['a', 'b']);
    expect(actions.reveal).toHaveBeenCalledWith(
      { x: 0, y: 0, w: 400, h: 50 },
      expect.objectContaining({ key: 'two' }),
    );
  });

  it('does nothing for a row whose elements are all gone', () => {
    checkOf([finding({ key: 'gone', elementIds: ['gone'] })]);
    const actions = actionsOf();
    render(<DiagramCheckTool actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Problem: Orders overlaps Payments.' }));
    expect(actions.select).not.toHaveBeenCalled();
  });

  it('fixes in one commit, then looks again', async () => {
    checkOf([reroute]);
    const actions = actionsOf();
    render(<DiagramCheckTool actions={actions} />);
    store.recheck.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Reroute Orders' }));
    await waitFor(() => expect(actions.commitElements).toHaveBeenCalledTimes(1));
    expect(actions.applyFix).toHaveBeenCalledWith(tab, 'set a line=angled');
    const map = (actions.commitElements as ReturnType<typeof vi.fn>).mock.calls[0]![0] as (
      els: Element[],
    ) => Element[];
    expect(map([])[0]!.id).toBe('a!');
    expect(tracked).toContain('UI·Used·DiagramCheckFix.Reroute');
    expect(store.recheck).toHaveBeenCalled();
  });

  it('says a problem has changed when its fix no longer applies', async () => {
    checkOf([reroute]);
    const actions = actionsOf({ applyFix: vi.fn(async () => null) });
    render(<DiagramCheckTool actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reroute Orders' }));
    expect((await screen.findByRole('alert')).textContent).toBe(CHANGED_NOTICE);
    expect(actions.commitElements).not.toHaveBeenCalled();
  });

  it('opens Tidy Up for a tangle', () => {
    checkOf([tangle]);
    render(<DiagramCheckTool actions={actionsOf()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open Tidy Up' }));
    expect(door.request).toHaveBeenCalledWith('tidy-up');
    expect(tracked).toContain('UI·Used·DiagramCheckFix.TidyUp');
  });

  it('holds Fix on a locked tab, saying why, but still offers Tidy Up', () => {
    checkOf([reroute, tangle, picture]);
    render(<DiagramCheckTool actions={actionsOf({ blocked: 'This tab is locked.' })} />);
    const fix = screen.getByRole<HTMLButtonElement>('button', { name: 'Reroute Orders' });
    expect(fix.disabled).toBe(true);
    expect(fix.title).toBe('This tab is locked.');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Open Tidy Up' }).disabled).toBe(
      false,
    );
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Describe this picture' }).disabled,
    ).toBe(true);
  });

  it('moves between rows with the arrows, Home and End', () => {
    checkOf([reroute, tangle, finding({ key: 'third', text: 'Third one.' })]);
    render(<DiagramCheckTool actions={actionsOf()} />);
    const list = screen.getByRole('list', { name: 'Problems' });
    const rows = list.querySelectorAll<HTMLElement>('[data-check-row]');
    rows[0]!.focus();
    fireEvent.keyDown(rows[0]!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(rows[1]);
    fireEvent.keyDown(rows[1]!, { key: 'End' });
    expect(document.activeElement).toBe(rows[2]);
    fireEvent.keyDown(rows[2]!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(rows[2]);
    fireEvent.keyDown(rows[2]!, { key: 'Home' });
    expect(document.activeElement).toBe(rows[0]);
    fireEvent.keyDown(rows[0]!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(rows[0]);
    // Other keys, and arrows from a Fix button, are left alone.
    fireEvent.keyDown(rows[0]!, { key: 'x' });
    const fix = screen.getByRole('button', { name: 'Reroute Orders' });
    fix.focus();
    fireEvent.keyDown(fix, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(fix);
  });

  it("saves a picture's description in one commit, cleaned", async () => {
    checkOf([picture]);
    const actions = actionsOf();
    render(<DiagramCheckTool actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Describe this picture' }));
    const field = await screen.findByLabelText('Describe this picture');
    expect(document.activeElement).toBe(field);
    expect(screen.queryByRole('button', { name: 'Write with AI' })).toBeNull();
    fireEvent.change(field, { target: { value: '  A   red bicycle  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.commitElements).toHaveBeenCalledTimes(1);
    const map = (actions.commitElements as ReturnType<typeof vi.fn>).mock.calls[0]![0] as (
      els: Element[],
    ) => Element[];
    const out = map(tab.elements);
    expect(out.find((el) => el.id === 'p')).toMatchObject({ alt: 'A red bicycle' });
    expect(out[0]).toBe(tab.elements[0]);
    expect(tracked).toContain('UI·Used·DiagramCheckAltText');
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it("clears a picture's description saved empty", async () => {
    checkOf([{ ...picture, alt: { target: 'image', elementId: 'q', current: 'IMG_1.jpg' } }]);
    const withAlt = { ...tab, elements: [...tab.elements, pic('q', 'IMG_1.jpg')] };
    const actions = actionsOf({ tab: withAlt });
    render(<DiagramCheckTool actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Describe this picture' }));
    const field = await screen.findByLabelText<HTMLTextAreaElement>('Describe this picture');
    expect(field.value).toBe('IMG_1.jpg');
    fireEvent.change(field, { target: { value: ' ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    const map = (actions.commitElements as ReturnType<typeof vi.fn>).mock.calls[0]![0] as (
      els: Element[],
    ) => Element[];
    expect(map(withAlt.elements).find((el) => el.id === 'q')).not.toHaveProperty('alt');
  });

  it("saves the tab's description through its own setter", async () => {
    checkOf([], [describeTab]);
    const actions = actionsOf();
    render(<DiagramCheckTool actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Suggestions (1)' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Describe this tab' }));
    const field = await screen.findByLabelText('Describe this tab');
    fireEvent.change(field, { target: { value: 'How an order is paid for.' } });
    fireEvent.submit(field.closest('form')!);
    expect(actions.setTabDescription).toHaveBeenCalledWith('How an order is paid for.');
    expect(actions.commitElements).not.toHaveBeenCalled();
  });

  it('closes the field on Cancel and on Escape, writing nothing', async () => {
    checkOf([picture]);
    const actions = actionsOf();
    render(<DiagramCheckTool actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Describe this picture' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Describe this picture' }));
    const field = await screen.findByLabelText('Describe this picture');
    fireEvent.keyDown(field, { key: 'a' });
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(actions.commitElements).not.toHaveBeenCalled();
  });

  it('fills the field with what AI wrote, for the person to Save', async () => {
    checkOf([picture]);
    let resolve: (text: string) => void = () => {};
    const writeWithAi = vi.fn(() => new Promise<string>((r) => (resolve = r)));
    const actions = actionsOf({ writeWithAi });
    render(<DiagramCheckTool actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Describe this picture' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Write with AI' }));
    expect(writeWithAi).toHaveBeenCalledWith({ kind: 'image', imageId: 'img-p' });
    expect(await screen.findByRole('button', { name: 'Writing…' })).toBeTruthy();
    await act(async () => resolve('A red bicycle against a wall.'));
    const field = await screen.findByLabelText<HTMLTextAreaElement>('Describe this picture');
    await waitFor(() => expect(field.value).toBe('A red bicycle against a wall.'));
    expect(actions.commitElements).not.toHaveBeenCalled();
  });

  it("asks AI for the tab's words with the tab as target", async () => {
    checkOf([], [describeTab]);
    const writeWithAi = vi.fn(async () => 'An order flow.');
    render(<DiagramCheckTool actions={actionsOf({ writeWithAi })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Suggestions (1)' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Describe this tab' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Write with AI' }));
    expect(writeWithAi).toHaveBeenCalledWith({ kind: 'tab' });
  });

  it('says a refusal in its own words, and anything else as offline', async () => {
    checkOf([picture]);
    const writeWithAi = vi
      .fn()
      .mockRejectedValueOnce(
        new AiRefusal(429, 'alt_text_built_in_limit', "Today's AI limit is used."),
      )
      .mockRejectedValueOnce(new Error('network'));
    render(<DiagramCheckTool actions={actionsOf({ writeWithAi })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Describe this picture' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Write with AI' }));
    expect((await screen.findByRole('alert')).textContent).toBe("Today's AI limit is used.");
    fireEvent.click(await screen.findByRole('button', { name: 'Write with AI' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).not.toContain('limit'));
  });

  it('offers no Write with AI for a picture element that is gone', async () => {
    checkOf([{ ...picture, alt: { target: 'image', elementId: 'gone', current: '' } }]);
    render(<DiagramCheckTool actions={actionsOf({ writeWithAi: vi.fn() })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Describe this picture' }));
    await screen.findByLabelText('Describe this picture');
    expect(screen.queryByRole('button', { name: 'Write with AI' })).toBeNull();
  });
});
