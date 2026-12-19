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
  fixToastWords,
  problemsLine,
  summaryOf,
  type DiagramCheckActions,
} from './DiagramCheckTool';
import { ELEMENT_LOCKED_NOTICE } from './CheckFindingRow';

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
  kind: 'box-overlap',
  subject: 'Orders',
  severity: 'warning',
  text: 'Orders overlaps Payments.',
  elementIds: ['a', 'b'],
  fix: null,
  ...over,
});

const reroute = finding({
  key: 'reroute',
  kind: 'arrow-behind-box',
  text: 'The arrow from Orders to Bus passes behind Payments.',
  elementIds: ['a'],
  fix: {
    kind: 'edit',
    action: 'Reroute',
    line: 'set a line=angled',
    subject: 'Orders',
    elementId: 'a',
  },
});
const tangle = finding({
  key: 'tangle',
  kind: 'edge-crossings',
  text: 'Arrows cross each other 7 times, which makes this tab hard to follow.',
  elementIds: ['a', 'b'],
  fix: { kind: 'tidy' },
});
const picture = finding({
  key: 'image-alt:p',
  kind: 'image-alt',
  text: 'A picture has no alt text.',
  elementIds: ['p'],
  alt: { target: 'image', elementId: 'p', current: '' },
});
const describeTab = finding({
  key: 'tab-description',
  kind: 'tab-description',
  severity: 'info',
  text: 'This tab has no description for people using a screen reader.',
  elementIds: [],
  alt: { target: 'tab' },
});
const isolated = finding({
  key: 'isolated',
  kind: 'node-isolated',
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
    applyFixes: vi.fn(async (t: Tab, lines: readonly string[]) => ({
      elements: t.elements.slice(0, 1),
      applied: lines.length,
    })),
    fixed: vi.fn(),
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

  it('shows Looks good on a clean tab, its suggestions a tile and a link away', async () => {
    checkOf([], [isolated]);
    render(<DiagramCheckTool actions={actionsOf()} />);
    expect(screen.getByText('Looks good')).toBeTruthy();
    expect(screen.getByText('Nothing on this tab needs fixing.')).toBeTruthy();
    const problems = screen.getByRole('tab', { name: /^Problems/ });
    expect(problems.getAttribute('aria-selected')).toBe('true');
    expect(problems.textContent).toBe('Problems0all clear');
    expect(screen.queryByText('Orders has no arrows to or from it.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Review 1 suggestion' }));
    expect(
      await screen.findByText('Connect it, or remove it if it is not part of the diagram.'),
    ).toBeTruthy();
    expect(screen.getByRole('tab', { name: /^Suggestions/ }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe(
      'diagram-check-tab-suggestions',
    );
  });

  it('shows Looks good with no link on a clean tab with no suggestions', async () => {
    checkOf([]);
    render(<DiagramCheckTool actions={actionsOf()} />);
    expect(screen.getByText('Nothing on this tab needs fixing.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Review/ })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: /^Suggestions/ }));
    expect(await screen.findByText('Nothing to suggest')).toBeTruthy();
  });

  it('reads All fixed once the problems it showed are gone, suggestions or not', () => {
    checkOf([reroute], [isolated]);
    const view = render(<DiagramCheckTool actions={actionsOf()} />);
    checkOf([], [isolated]);
    view.rerender(<DiagramCheckTool actions={actionsOf()} />);
    expect(screen.getByText('All fixed')).toBeTruthy();
    expect(screen.getByText('Every problem on this tab is fixed.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Review 1 suggestion' })).toBeTruthy();
  });

  it('moves between the tiles with the arrow keys, Home and End', () => {
    checkOf([reroute], [isolated]);
    render(<DiagramCheckTool actions={actionsOf()} />);
    const problems = screen.getByRole('tab', { name: /^Problems/ });
    const suggestions = screen.getByRole('tab', { name: /^Suggestions/ });
    expect(problems.textContent).toBe('Problems11 warning');
    expect(problems.tabIndex).toBe(0);
    expect(suggestions.tabIndex).toBe(-1);
    problems.focus();
    fireEvent.keyDown(problems, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(suggestions);
    expect(suggestions.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(suggestions, { key: 'Home' });
    expect(document.activeElement).toBe(problems);
    fireEvent.keyDown(problems, { key: 'End' });
    expect(document.activeElement).toBe(suggestions);
    fireEvent.keyDown(suggestions, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(problems);
    fireEvent.keyDown(problems, { key: 'x' });
    expect(document.activeElement).toBe(problems);
  });

  it('says there is nothing to check on an empty tab', () => {
    checkOf([], [], true);
    render(<DiagramCheckTool actions={actionsOf()} />);
    expect(screen.getByText('Nothing to check yet')).toBeTruthy();
    expect(screen.queryByText('Looks good')).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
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
    expect(screen.getByRole('tab', { name: /^Problems/ }).textContent).toBe('Problems22 warnings');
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
    expect(actions.fixed).toHaveBeenCalledWith('Rerouted Orders.');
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
    checkOf([
      reroute,
      tangle,
      finding({ key: 'third', kind: 'label-overflow', text: 'Third one.' }),
    ]);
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
    fireEvent.click(screen.getByRole('tab', { name: /^Suggestions/ }));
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
    fireEvent.click(screen.getByRole('tab', { name: /^Suggestions/ }));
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

  it('folds findings of one kind into a group, Fix All running them in one commit', async () => {
    const colour = (n: number) =>
      finding({
        key: `colour:${n}`,
        kind: 'colour-on-themed',
        severity: 'info',
        text: `Box ${n} uses its own fill rather than the theme's.`,
        subject: `Box ${n}`,
        elementIds: ['a'],
        fix: {
          kind: 'edit',
          action: 'UseTheme',
          line: `set b${n} fill=`,
          subject: `"Box ${n}"`,
          elementId: `b${n}`,
        },
      });
    const many = Array.from({ length: 10 }, (_, n) => colour(n));
    checkOf([], [isolated, ...many]);
    const actions = actionsOf();
    render(<DiagramCheckTool actions={actions} />);
    fireEvent.click(screen.getByRole('tab', { name: /^Suggestions/ }));
    const group = await screen.findByRole('button', {
      name: 'Own colours, not the theme\u2019s, 10 suggestions',
    });
    // The bigger group first.
    const list = screen.getByRole('list', { name: 'Suggestions' });
    expect(list.firstElementChild!.getAttribute('data-check-group')).toBe('colour-on-themed');
    expect(group.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Box 0')).toBeNull();
    fireEvent.click(group);
    const first = await screen.findByRole('button', { name: /^Suggestion: Box 0 uses/ });
    expect(first.textContent).toBe('Box 0');
    expect(screen.queryByText('Box 9')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show 2 more' }));
    expect(await screen.findByText('Box 9')).toBeTruthy();
    // A row pressed is marked as the one the canvas shows.
    fireEvent.click(screen.getByRole('button', { name: /^Suggestion: Box 3 uses/ }));
    expect(
      screen.getByRole('button', { name: /^Suggestion: Box 3 uses/ }).getAttribute('aria-current'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Use Theme on all 10' }));
    await waitFor(() => expect(actions.commitElements).toHaveBeenCalledTimes(1));
    expect(actions.applyFixes).toHaveBeenCalledWith(
      tab,
      many.map((f) => (f.fix?.kind === 'edit' ? f.fix.line : '')),
    );
    expect(actions.fixed).toHaveBeenCalledWith('Used the theme on 10 elements.');
    expect(tracked.filter((t) => t === 'UI·Used·DiagramCheckFix.UseTheme')).toHaveLength(1);
    fireEvent.click(group);
    await waitFor(() => expect(screen.queryByText('Box 9')).toBeNull());
  });

  it('says Fix All no longer applies when none of its fixes does', async () => {
    const two = [0, 1].map((n) =>
      finding({
        key: `r${n}`,
        kind: 'arrow-behind-box',
        subject: `Arrow ${n}`,
        fix: {
          kind: 'edit',
          action: 'Reroute',
          line: `set x${n} line=angled`,
          subject: `x${n}`,
          elementId: `x${n}`,
        },
      }),
    );
    checkOf(two);
    const actions = actionsOf({ applyFixes: vi.fn(async () => null) });
    render(<DiagramCheckTool actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reroute on all 2' }));
    expect((await screen.findByRole('alert')).textContent).toBe(CHANGED_NOTICE);
    expect(actions.commitElements).not.toHaveBeenCalled();
  });

  it('holds Fix All on a locked tab', () => {
    const two = [0, 1].map((n) =>
      finding({
        key: `r${n}`,
        kind: 'arrow-behind-box',
        fix: {
          kind: 'edit',
          action: 'Reroute',
          line: `set x${n} line=angled`,
          subject: `x${n}`,
          elementId: `x${n}`,
        },
      }),
    );
    checkOf(two);
    render(<DiagramCheckTool actions={actionsOf({ blocked: 'This tab is locked.' })} />);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Reroute on all 2' }).disabled,
    ).toBe(true);
  });

  it('holds Fix and Describe on a locked element, saying why, never claiming the problem changed', () => {
    checkOf([reroute, picture]);
    const locked: Tab = {
      ...tab,
      elements: tab.elements.map((el) =>
        el.id === 'a' || el.id === 'p' ? { ...el, locked: true } : el,
      ),
    };
    const actions = actionsOf({ tab: locked });
    render(<DiagramCheckTool actions={actions} />);
    const fix = screen.getByRole<HTMLButtonElement>('button', { name: 'Reroute Orders' });
    expect(fix.disabled).toBe(true);
    expect(fix.title).toBe(ELEMENT_LOCKED_NOTICE);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Describe this picture' }).disabled,
    ).toBe(true);
    fireEvent.click(fix);
    expect(actions.applyFix).not.toHaveBeenCalled();
  });

  it('holds a fix on an element of a locked layer', () => {
    checkOf([reroute]);
    const onLocked: Tab = {
      ...tab,
      layers: [{ id: 'l1', name: 'Base', visible: true, locked: true }],
      elements: tab.elements.map((el) => (el.id === 'a' ? { ...el, layerId: 'l1' } : el)),
    };
    render(<DiagramCheckTool actions={actionsOf({ tab: onLocked })} />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Reroute Orders' }).disabled).toBe(
      true,
    );
  });

  it('runs Fix All on the unlocked elements only, and holds it when every one is locked', async () => {
    const two = ['a', 'b'].map((id) =>
      finding({
        key: `r-${id}`,
        kind: 'arrow-behind-box',
        subject: id,
        fix: {
          kind: 'edit',
          action: 'Reroute',
          line: `set ${id} line=angled`,
          subject: id,
          elementId: id,
        },
      }),
    );
    checkOf(two);
    const lock = (ids: string[]): Tab => ({
      ...tab,
      elements: tab.elements.map((el) => (ids.includes(el.id) ? { ...el, locked: true } : el)),
    });
    const actions = actionsOf({ tab: lock(['a']) });
    const { unmount } = render(<DiagramCheckTool actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reroute on all 2' }));
    await waitFor(() => expect(actions.commitElements).toHaveBeenCalledTimes(1));
    expect(actions.applyFixes).toHaveBeenCalledWith(lock(['a']), ['set b line=angled']);
    unmount();
    render(<DiagramCheckTool actions={actionsOf({ tab: lock(['a', 'b']) })} />);
    const all = screen.getByRole<HTMLButtonElement>('button', { name: 'Reroute on all 2' });
    expect(all.disabled).toBe(true);
    expect(all.title).toBe(ELEMENT_LOCKED_NOTICE);
  });

  it('offers no Fix All for a group whose findings have no one-press fix', () => {
    checkOf([
      finding({ key: 'i1', kind: 'node-isolated', subject: 'A' }),
      finding({ key: 'i2', kind: 'node-isolated', subject: 'B' }),
    ]);
    render(<DiagramCheckTool actions={actionsOf()} />);
    expect(screen.getByRole('button', { name: 'Boxes with no arrows, 2 problems' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Fix all/ })).toBeNull();
  });
});

describe('fixToastWords', () => {
  it('names what one fix changed, in curly quotes', () => {
    expect(fixToastWords({ action: 'Reroute', subject: 'the arrow from "A" to "B"' })).toBe(
      'Rerouted the arrow from \u201cA\u201d to \u201cB\u201d.',
    );
    for (const action of [
      'Move',
      'MoveLabel',
      'MoveName',
      'Widen',
      'MakeTaller',
      'SmallerText',
      'MoveApart',
      'MoveInside',
      'Delete',
      'UseTheme',
    ] as const)
      expect(fixToastWords({ action, subject: 'x' })).toMatch(/x.*\.$/);
  });

  it('counts what Fix All changed, by its one action, else as problems', () => {
    expect(fixToastWords({ actions: ['UseTheme'], applied: 1 })).toBe(
      'Used the theme on 1 element.',
    );
    expect(fixToastWords({ actions: ['MoveApart', 'Move'], applied: 3 })).toBe('Fixed 3 problems.');
    for (const action of [
      'Reroute',
      'Move',
      'MoveLabel',
      'MoveName',
      'Widen',
      'MakeTaller',
      'SmallerText',
      'MoveApart',
      'MoveInside',
      'Delete',
    ] as const)
      expect(fixToastWords({ actions: [action], applied: 2 })).toMatch(/2 .*\.$/);
  });
});

describe('problemsLine', () => {
  it('counts errors and warnings', () => {
    expect(problemsLine([])).toBe('all clear');
    expect(
      problemsLine([
        finding({ severity: 'error' }),
        finding({ severity: 'warning' }),
        finding({ severity: 'warning' }),
      ]),
    ).toBe('1 error, 2 warnings');
  });
});
