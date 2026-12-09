// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item, ItemTypeDef } from '@liveplanner/items';
import {
  SESSION_TIMEBOX_MAX_MS,
  type SessionDecision,
  type SessionSetup,
} from '@liveplanner/project';
import type { PlanContextValue } from '@/components/plan/PlanContext';
import { SessionSetupDialog } from './SessionSetupDialog';
import { SessionStartHost } from './SessionStartHost';

const tracked: string[][] = [];
vi.mock('@/lib/telemetry', () => ({
  track: (...args: string[]) => tracked.push(args),
}));

// docs/specs/026-plan/session-tabs.md "Making one": Set Up Refinement's groups, its live queue, the empty and missing
// states, Start Session and Start Anyway, and Session Settings' marks and Save Changes.
afterEach(cleanup);

const type = (id: string, statuses: string[]): ItemTypeDef => ({
  id,
  label: id[0]!.toUpperCase() + id.slice(1),
  newTitle: `New ${id}`,
  glyph: 'task',
  color: '#7c3aed',
  fields: ['title', 'status', 'priority'],
  statuses,
});
let n = 0;
const card = (t: string, status: string): Item => ({
  id: `c${++n}`,
  type: t,
  key: n,
  rank: `r${n}`,
  fields: { title: `Card ${n}`, status },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: { id: 'p', name: 'P', color: '#000' },
  updatedBy: { id: 'p', name: 'P', color: '#000' },
});
// Card ids and numbers count from 1 in each test.
beforeEach(() => {
  n = 0;
});
const TYPES = [type('task', ['backlog', 'ready', 'done']), type('bug', ['triage', 'done'])];
const NAMES = new Map([
  ['backlog', 'Backlog'],
  ['ready', 'Ready'],
  ['triage', 'Triage'],
  ['done', 'Done'],
]);
const plan = (types = TYPES) =>
  ({
    items: new Map(
      [card('task', 'backlog'), card('task', 'backlog'), card('bug', 'triage')].map((i) => [
        i.id,
        i,
      ]),
    ),
    types,
    statusNames: NAMES,
  }) as unknown as PlanContextValue;

function open(initial: SessionSetup, settings = false, types = TYPES) {
  const onDone = vi.fn<(setup: SessionSetup) => void>();
  const onClose = vi.fn();
  render(
    <SessionSetupDialog
      sessionKind="refinement"
      initial={initial}
      plan={plan(types)}
      settings={settings}
      onDone={onDone}
      onClose={onClose}
    />,
  );
  return { onDone, onClose };
}
const pill = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });
const tick = (name: string) => screen.getByRole('checkbox', { name: new RegExp(`^${name}`) });
const preview = () => screen.getByRole('status').textContent;
const start = () => screen.getByRole('button', { name: /^Start (Session|Anyway)$/ });
const queued = () =>
  [...screen.getByRole('list', { name: 'Queued cards' }).querySelectorAll('[data-queue-row]')].map(
    (r) => r.getAttribute('data-queue-row'),
  );

describe('SessionSetupDialog', () => {
  it('starts empty and says what is missing, then queues the cards live and starts on the first', () => {
    const { onDone } = open({ typeIds: [], statuses: [] });
    expect(screen.getByRole('heading', { name: 'Set Up Refinement' })).toBeTruthy();
    // Four groups, each its own heading.
    for (const g of ['Cards', 'Order', 'Limits'])
      expect(screen.getByRole('heading', { name: g })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe(
      'Pick at least one card type to fill the queue.',
    );
    expect(preview()).toBe('No cards queued');
    expect(start().getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(start());
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(pill('Task'));
    expect(screen.getByRole('alert').textContent).toBe(
      'Pick at least one stage to fill the queue.',
    );
    // The stage row counts its cards.
    expect(tick('Backlog').closest('label')!.textContent).toBe('Backlog2 cards');
    fireEvent.click(tick('Backlog'));
    expect(screen.queryByRole('alert')).toBeNull();
    // The queue pane lists the real cards as the picks change.
    expect(queued()).toEqual(['c1', 'c2']);
    expect(screen.getByText('Board Order.')).toBeTruthy();
    expect(preview()).toBe('Starts on T-1.');
    fireEvent.click(start());
    expect(onDone).toHaveBeenCalledWith({ typeIds: ['task'], statuses: ['backlog'] });
  });

  it('names the tab in the footer while it keeps its default name', () => {
    render(
      <SessionSetupDialog
        sessionKind="refinement"
        initial={{ typeIds: ['task'], statuses: ['backlog'] }}
        plan={plan()}
        settings={false}
        renames
        onDone={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(preview()).toBe('Names the tab Refinement and starts on T-1.');
  });

  it('a type dropped takes its stages with it', () => {
    const { onDone } = open({ typeIds: ['task', 'bug'], statuses: ['backlog', 'triage'] });
    expect(queued()).toEqual(['c1', 'c2', 'c3']);
    fireEvent.click(pill('Bug'));
    expect(queued()).toEqual(['c1', 'c2']);
    fireEvent.click(start());
    expect(onDone).toHaveBeenCalledWith({ typeIds: ['task'], statuses: ['backlog'] });
  });

  it('with no card matching, says so, offers the fullest stage and starts anyway', () => {
    const { onDone } = open({ typeIds: ['task'], statuses: ['ready'] });
    expect(screen.getByText('No cards in Ready yet')).toBeTruthy();
    expect(
      screen.getByText(
        'Start anyway and cards moved into Ready join as they arrive, or add Backlog’s 2.',
      ),
    ).toBeTruthy();
    expect(preview()).toBe('No cards match yet.');
    fireEvent.click(screen.getByRole('button', { name: 'Start Anyway' }));
    expect(onDone).toHaveBeenLastCalledWith({ typeIds: ['task'], statuses: ['ready'] });
    expect(tracked).toContainEqual(['Plan', 'Used', 'SessionStartAnyway']);
    fireEvent.click(screen.getByRole('button', { name: 'Add Backlog' }));
    expect(tracked).toContainEqual(['Plan', 'Used', 'SessionStageAdded']);
    expect(queued()).toEqual(['c1', 'c2']);
    expect(screen.getByRole('button', { name: 'Start Session' })).toBeTruthy();
  });

  it('sorts by a field then another, each way, and back to board order', () => {
    const { onDone } = open({ typeIds: ['task'], statuses: ['backlog'] });
    expect(screen.queryByLabelText('Then By')).toBeNull();
    fireEvent.change(screen.getByLabelText('Sort By'), { target: { value: 'priority' } });
    expect(screen.getByText(/^Priority, /)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Sort By direction'), { target: { value: 'asc' } });
    fireEvent.change(screen.getByLabelText('Then By'), { target: { value: 'createdAt' } });
    fireEvent.change(screen.getByLabelText('Then By direction'), { target: { value: 'desc' } });
    fireEvent.click(start());
    expect(onDone.mock.calls[0]![0].sortBy).toEqual([
      expect.objectContaining({ field: 'priority', dir: 'asc' }),
      expect.objectContaining({ field: 'createdAt', dir: 'desc' }),
    ]);
    fireEvent.change(screen.getByLabelText('Sort By'), { target: { value: '' } });
    fireEvent.click(start());
    expect(onDone.mock.calls[1]![0]).not.toHaveProperty('sortBy');
  });

  it('names a stage Refined takes each type to, or the next one it names', () => {
    const { onDone } = open({ typeIds: ['task'], statuses: ['backlog'] });
    expect(screen.getByText('When Refined, each type moves to')).toBeTruthy();
    const to = screen.getByLabelText<HTMLSelectElement>('Task cards move to');
    // Backlog's Next Stage is Ready.
    expect(to.options[0]!.textContent).toBe('Next Stage (Ready)');
    fireEvent.change(to, { target: { value: 'done' } });
    fireEvent.click(start());
    expect(onDone.mock.calls[0]![0].targets).toEqual({ task: 'done' });
    fireEvent.change(to, { target: { value: '' } });
    fireEvent.click(start());
    expect(onDone.mock.calls[1]![0]).not.toHaveProperty('targets');
  });

  it('a timebox from a chip or typed, kept within its bounds, and Off', () => {
    const { onDone } = open({ typeIds: ['task'], statuses: ['backlog'], timeboxMs: 180_000 });
    expect(screen.getByText('Timebox is per card')).toBeTruthy();
    expect(pill('3 min').getAttribute('aria-pressed')).toBe('true');
    const typed = screen.getByPlaceholderText<HTMLInputElement>('Other');
    // A chip's length shows on its chip, not in Other.
    expect(typed.value).toBe('');
    fireEvent.change(typed, { target: { value: '99' } });
    fireEvent.click(start());
    expect(onDone.mock.calls[0]![0].timeboxMs).toBe(SESSION_TIMEBOX_MAX_MS);
    expect(typed.value).toBe('30');
    fireEvent.click(pill('Off'));
    fireEvent.click(start());
    expect(onDone.mock.calls[1]![0]).not.toHaveProperty('timeboxMs');
    fireEvent.click(pill('5 min'));
    fireEvent.click(start());
    expect(onDone.mock.calls[2]![0].timeboxMs).toBe(300_000);
  });

  it('a plan with no card types says what to do first, and its button closes back to Start Planning', () => {
    const { onClose } = open({ typeIds: [], statuses: [] }, false, []);
    expect(screen.getByText('This plan has no cards to walk through')).toBeTruthy();
    expect(preview()).toBe('Nothing to queue yet');
    expect(start().getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Add a Board' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('a stage the plan has no name for shows its id', () => {
    open(
      { typeIds: ['odd'], statuses: ['limbo'], sortBy: [{ field: 'gone', dir: 'asc' }] },
      false,
      [type('odd', ['limbo'])],
    );
    expect(tick('limbo').closest('label')!.textContent).toBe('limbo0 cards');
    // A sort on a field the types no longer have still reads.
    expect(screen.getByText(/^gone, /)).toBeTruthy();
  });
});

// docs/specs/026-plan/session-tabs.md "Making one": Session Settings differs only where editing differs from making.
describe('Session Settings', () => {
  function settings(initial: SessionSetup, decided?: Record<string, SessionDecision>) {
    const onDone = vi.fn<(setup: SessionSetup) => void>();
    render(
      <SessionSetupDialog
        sessionKind="refinement"
        initial={initial}
        plan={plan()}
        settings
        decided={decided}
        onDone={onDone}
        onClose={vi.fn()}
      />,
    );
    return onDone;
  }
  const decision = (outcome: SessionDecision['outcome'], at: number): SessionDecision => ({
    outcome,
    at,
    by: 'Sam',
  });

  it('names the progress, leads the queue with decided cards and saves only once changed', () => {
    const onDone = settings(
      { typeIds: ['task', 'bug'], statuses: ['backlog'] },
      { c3: decision('refined', 1) },
    );
    expect(screen.getByRole('heading', { name: 'Session Settings' })).toBeTruthy();
    expect(
      screen.getByText(/Refinement · 1 of 3 decided\. Decided cards keep their outcome\./),
    ).toBeTruthy();
    expect(
      within(screen.getByRole('complementary', { name: 'Queue Preview' })).getByText('1 decided'),
    ).toBeTruthy();
    // The decided card leads, with its outcome's glyph.
    expect(queued()).toEqual(['c3', 'c1', 'c2']);
    expect(screen.getByText('Refined')).toBeTruthy();
    expect(preview()).toBe('No changes yet.');
    const save = screen.getByRole('button', { name: 'Save Changes' });
    expect(save.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(save);
    expect(onDone).not.toHaveBeenCalled();
    expect(document.querySelector('[data-setup-changed]')).toBeNull();
    fireEvent.click(tick('Triage'));
    // One group changed: Cards wears the tag, and the stage its dot.
    const tags = [...document.querySelectorAll('[data-setup-changed]')];
    expect(
      tags.map((t) => t.closest('[data-setup-group]')!.getAttribute('data-setup-group')),
    ).toEqual(['cards']);
    expect(tick('Triage').closest('label')!.querySelector('[data-stage-changed]')).toBeTruthy();
    expect(preview()).toBe('1 change. Saving sorts the 2 cards still to go afresh.');
    fireEvent.change(screen.getByLabelText('Sort By'), { target: { value: 'priority' } });
    expect(preview()).toBe('2 changes. Saving sorts the 2 cards still to go afresh.');
    fireEvent.click(save);
    expect(onDone).toHaveBeenCalledWith(
      expect.objectContaining({ statuses: ['backlog', 'triage'] }),
    );
  });

  it('a change undone takes its mark away', () => {
    settings({ typeIds: ['task'], statuses: ['backlog'], timeboxMs: 120_000 });
    fireEvent.click(pill('5 min'));
    expect(document.querySelector('[data-setup-group="limits"] [data-setup-changed]')).toBeTruthy();
    fireEvent.click(pill('2 min'));
    expect(document.querySelector('[data-setup-changed]')).toBeNull();
    expect(preview()).toBe('No changes yet.');
  });
});

describe('SessionSetupDialog, a long backlog', () => {
  it('says the preview is the first cards when the queue is capped', () => {
    const many = Array.from({ length: 501 }, () => card('task', 'backlog'));
    render(
      <SessionSetupDialog
        sessionKind="refinement"
        initial={{ typeIds: ['task'], statuses: ['backlog'] }}
        plan={{ ...plan(), items: new Map(many.map((i) => [i.id, i])) }}
        settings={false}
        onDone={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(preview()).toMatch(/^Starts on T-\d+\. Queues the first 500\.$/);
    // The pane lists the first 50, then says how many more.
    expect(queued()).toHaveLength(50);
    expect(screen.getByText(/^and 450 more\./)).toBeTruthy();
  });
});

describe('SessionStartHost', () => {
  it('opens Set Up Refinement on its first picks and hands Start Session on', () => {
    const onStart = vi.fn();
    render(
      <SessionStartHost
        sessionKind="refinement"
        plan={plan()}
        onStart={onStart}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(start());
    expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ typeIds: expect.any(Array) }));
  });
});

// docs/specs/026-plan/session-tabs.md "Sprint Planning": When Committed, Capacity and the no-Estimate note.
describe('Set Up Sprint Planning', () => {
  it('names its target part, notes types with no Estimate, and keeps a capacity', () => {
    const onDone = vi.fn<(setup: SessionSetup) => void>();
    const withEstimate = { ...TYPES[0]!, fields: ['title', 'status', 'estimate'] };
    render(
      <SessionSetupDialog
        sessionKind="planning"
        initial={{ typeIds: ['task', 'bug'], statuses: ['backlog'] }}
        plan={plan([withEstimate, TYPES[1]!])}
        settings={false}
        onDone={onDone}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Set Up Sprint Planning' })).toBeTruthy();
    expect(screen.getByText('When Committed, each type moves to')).toBeTruthy();
    // The queue counts its points; neither card has an estimate.
    expect(
      screen.getByText(
        (_, el) =>
          el?.textContent === '0 points' && el.tagName === 'SPAN' && !!el.querySelector('span'),
      ),
    ).toBeTruthy();
    expect(screen.getByText(/2 cards have no estimate\./)).toBeTruthy();
    expect(
      screen.getByText('Bug has no Estimate field: its cards count as no estimate.'),
    ).toBeTruthy();
    const capacity = screen.getByLabelText<HTMLInputElement>('Capacity in points');
    expect(capacity.value).toBe('');
    fireEvent.change(capacity, { target: { value: '30' } });
    expect(
      screen.getByText(
        (_, el) =>
          el?.textContent === '0 of 30 points' &&
          el.tagName === 'SPAN' &&
          !!el.querySelector('span'),
      ),
    ).toBeTruthy();
    fireEvent.click(start());
    expect(onDone).toHaveBeenLastCalledWith({
      typeIds: ['task', 'bug'],
      statuses: ['backlog'],
      capacity: 30,
    });
    fireEvent.change(capacity, { target: { value: '' } });
    fireEvent.click(start());
    expect(onDone).toHaveBeenLastCalledWith({ typeIds: ['task', 'bug'], statuses: ['backlog'] });
  });

  it('notes several types with no Estimate together, and none when every type has one', () => {
    render(
      <SessionSetupDialog
        sessionKind="planning"
        initial={{ typeIds: ['task', 'bug'], statuses: ['backlog'] }}
        plan={plan()}
        settings={false}
        onDone={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(
      screen.getByText('Task and Bug have no Estimate field: their cards count as no estimate.'),
    ).toBeTruthy();
    cleanup();
    render(
      <SessionSetupDialog
        sessionKind="planning"
        initial={{ typeIds: ['task'], statuses: ['backlog'] }}
        plan={plan([{ ...TYPES[0]!, fields: ['title', 'status', 'estimate'] }])}
        settings
        onDone={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByText(/no Estimate field/)).toBeNull();
    cleanup();
    // Refinement has no Capacity.
    open({ typeIds: ['task'], statuses: ['backlog'] });
    expect(screen.queryByText(/no Estimate field/)).toBeNull();
    expect(screen.queryByLabelText('Capacity in points')).toBeNull();
  });
});

// docs/specs/026-plan/session-tabs.md "Bug Triage", "Making one".
describe('Set Up Bug Triage', () => {
  it('names its parts, and keeps a stage When Closed takes each type to, or the Close Stage', () => {
    const onDone = vi.fn<(setup: SessionSetup) => void>();
    render(
      <SessionSetupDialog
        sessionKind="triage"
        initial={{ typeIds: ['bug'], statuses: ['triage'] }}
        plan={plan()}
        settings={false}
        onDone={onDone}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Set Up Bug Triage' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Intake Stages' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'When Accepted' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'When Closed' })).toBeTruthy();
    const closed = screen.getByLabelText<HTMLSelectElement>('Bug cards move to when closed');
    // Triage has no closing stage of its own here, so Close Stage names none; Accept's rows name the type.
    expect(closed.options[0]!.textContent).toBe('Bug moves to Close Stage');
    expect(
      screen.getByLabelText<HTMLSelectElement>('Bug cards move to').options[0]!.textContent,
    ).toBe('Bug moves to Next Stage');
    fireEvent.change(closed, { target: { value: 'done' } });
    fireEvent.click(start());
    expect(onDone).toHaveBeenLastCalledWith({
      typeIds: ['bug'],
      statuses: ['triage'],
      closeTargets: { bug: 'done' },
    });
    fireEvent.change(closed, { target: { value: '' } });
    fireEvent.click(start());
    expect(onDone).toHaveBeenLastCalledWith({ typeIds: ['bug'], statuses: ['triage'] });
    cleanup();
    // Refinement has no When Closed.
    open({ typeIds: ['task'], statuses: ['backlog'] });
    expect(screen.queryByRole('heading', { name: 'When Closed' })).toBeNull();
  });
});
