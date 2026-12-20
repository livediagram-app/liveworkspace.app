// @vitest-environment jsdom
// docs/specs/026-plan/forecast.md and plan-views.md "Forecast": the tool in Tools (its scope picker, the history window,
// When and How Many, every state, Add to Dashboard for an Editor only, its telemetry) and the Dashboard widget, both
// worked out from the plan's flow read with the seeded runs, and the chart read by keys and a screen reader.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createShape, type PlanViewRef, type ShapeElement, type Tab } from '@liveplanner/project';
import {
  DAY_MS,
  ITEM_TYPES,
  dayLabel,
  todayNumber,
  type FlowCard,
  type Item,
} from '@liveplanner/items';
import type { FlowResponse } from '@liveplanner/api-schema';
import { PlanProvider, type PlanContextValue } from '@/components/plan/PlanContext';
import { EditorContext } from '@/app/project/[id]/EditorContext';

const fetchFlow = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/flow', () => ({ fetchFlow }));
const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));
type ToastAction = { message: string; actions: { onSelect: () => void }[] };
const toast = vi.hoisted(() => ({
  action: vi.fn<(t: ToastAction) => void>(),
  error: vi.fn(),
  success: vi.fn(),
}));
vi.mock('@/hooks/ui/useToast', () => ({ useToast: () => toast }));
const { ForecastToolView } = await import('./ForecastToolView');
const { PlanViewView } = await import('@/components/plan/views/PlanViewView');
const { forgetForecasts } = await import('./useForecastRun');
const { useForecastToolsItem, ForecastToolsPublisher } = await import('./forecast-tools-item');
const { useToolsDoorItems } = await import('@liveworkspace/workbench/components/chrome/tools-door');

// Friday 18 December 2026, local; the flow read's today is the same day.
const NOW = new Date(2026, 11, 18, 10);
const TODAY = todayNumber(NOW);
// Forecast's dates in the person's own date style (forecast.md "The answers"): "25 Dec" in the UK, "Dec 25" in the US.
const DEC_25 = dayLabel('2026-12-25');
const JAN_1 = dayLabel('2027-01-01', 'medium');
const JAN_15 = dayLabel('2027-01-15', 'medium');
const re = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SAM = { id: 'sam', name: 'Sam', color: '#2563eb' };
let seq = 0;
const card = (status: string, fields: Record<string, unknown> = {}, type = 'task'): Item => {
  seq += 1;
  return {
    id: `c${seq}`,
    type,
    key: seq,
    rank: `r${seq}`,
    fields: { title: `Card ${seq}`, status, ...fields },
    rev: 1,
    createdBy: SAM,
    updatedBy: SAM,
    createdAt: 0,
    updatedAt: 0,
  };
};
// A card finished on flow day `day`.
const finished = (id: string, day: number): FlowCard => ({
  id,
  type: 'task',
  createdAt: (day - 4) * DAY_MS,
  since: (day - 4) * DAY_MS,
  moves: [
    [(day - 1) * DAY_MS, 'todo', 'doing'],
    [day * DAY_MS + 3_600_000, 'doing', 'done'],
  ],
});
// Three cards finished in each of the last `weeks` whole weeks.
function history(weeks: number): FlowResponse {
  const cards: FlowCard[] = [];
  for (let w = 1; w <= weeks; w++)
    for (let k = 0; k < 3; k++) cards.push(finished(`h${w}-${k}`, TODAY - 7 * w - k));
  return { fromDay: TODAY - 179, toDay: TODAY, counts: [], cards };
}

const project = card('doing', {}, 'project');
const open = [
  card('todo', { parent: project.id, labels: ['ui'] }),
  card('todo', { parent: project.id }),
  card('doing'),
  card('doing'),
  card('todo'),
  card('todo'),
];
const done = [card('done', { parent: project.id }), card('done')];
const COLUMNS = [
  { id: 'k1', name: 'To Do', status: 'todo' },
  { id: 'k2', name: 'Doing', status: 'doing' },
  { id: 'k3', name: 'Done', status: 'done', done: true },
];
const boardEl = (id: string, title: string, filter?: object) =>
  ({
    ...createShape('plan-board', 0, 0),
    id,
    planBoard: { title, columns: COLUMNS, ...(filter ? { filter } : {}) },
  }) as ShapeElement;
const boardTab: Tab = {
  id: 't1',
  name: 'Sprint',
  kind: 'board',
  elements: [boardEl('b1', 'Sprint', { text: 'card 2' })],
};
const otherTab: Tab = {
  id: 't2',
  name: 'Ops',
  kind: 'board',
  elements: [boardEl('b2', 'Ops')],
};
const dashTab: Tab = { id: 't3', name: 'Overview', kind: 'dashboard', elements: [] };

let scopeN = 0;
function planWith(over: Partial<PlanContextValue> = {}): PlanContextValue {
  scopeN += 1;
  return {
    items: new Map([project, ...open, ...done].map((c) => [c.id, c])),
    types: ITEM_TYPES,
    status: 'ready',
    canEdit: true,
    self: { id: 'sam', name: 'Sam', color: '#2563eb' },
    // A scope of its own per test: the flow store keeps each read.
    itemsScope: { ownerId: 'o', projectId: `p${scopeN}`, shareCode: null, tabId: null },
    statusNames: new Map([
      ['todo', 'To Do'],
      ['doing', 'Doing'],
      ['done', 'Done'],
    ]),
    statusPhases: new Map([
      ['todo', 'todo'],
      ['doing', 'doing'],
      ['done', 'done'],
    ]),
    ...over,
  } as unknown as PlanContextValue;
}

const addViewToDashboard = vi.fn();
const setActiveId = vi.fn();
function editor(children: ReactNode, tabs: Tab[] = [boardTab, otherTab, dashTab]) {
  const value = {
    tabs,
    activeTab: tabs[0],
    planTabs: { addViewToDashboard },
    setActiveId,
    setSelectedId: vi.fn(),
    setMultiSelectedIds: vi.fn(),
    setEditingId: vi.fn(),
  } as never;
  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
}
function tool(plan: PlanContextValue | undefined, tabs?: Tab[]) {
  return render(editor(<PlanProvider value={plan}>{<ForecastToolView />}</PlanProvider>, tabs));
}
function widget(plan: PlanContextValue | undefined, settings: Omit<PlanViewRef, 'view'>) {
  const el = {
    ...createShape('plan-view', 0, 0),
    width: 720,
    height: 400,
    planView: { view: 'forecast', ...settings },
  } as ShapeElement;
  return render(editor(<PlanProvider value={plan}>{<PlanViewView element={el} />}</PlanProvider>));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  fetchFlow.mockReset();
  fetchFlow.mockResolvedValue(history(8));
  track.mockReset();
  toast.action.mockReset();
  toast.error.mockReset();
  addViewToDashboard.mockReset();
  forgetForecasts();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Forecast in Tools', () => {
  it("answers When for the open tab's board: the 85% and 50% dates and a likelihood chart, from 90 days", async () => {
    tool(planWith());
    const strong = await screen.findByText(
      /^85% likely by (\d{1,2} [A-Z][a-z]{2}( \d{4})?|[A-Z][a-z]{2} \d{1,2}(, \d{4})?)$/,
    );
    expect(strong.getAttribute('role')).toBe('status');
    expect(screen.getByText(/^50% likely by /)).toBeTruthy();
    expect(screen.getByText('Forecasting 7 open cards')).toBeTruthy();
    expect(screen.getByText(/From 12 weeks of finished cards: 2 a week on average/)).toBeTruthy();
    expect(screen.getByRole('group', { name: /^Likelihood by date\. 85% likely by/ })).toBeTruthy();
    expect(fetchFlow).toHaveBeenCalledWith(expect.anything(), 90);
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'Forecast');
  });

  it('gives the same answer every time for the same plan', async () => {
    tool(planWith());
    const first = (await screen.findByText(/^85% likely by /)).textContent;
    cleanup();
    forgetForecasts();
    tool(planWith());
    expect((await screen.findByText(/^85% likely by /)).textContent).toBe(first);
  });

  it('reads another history window when one is picked', async () => {
    tool(planWith());
    await screen.findByText(/^85% likely by /);
    fireEvent.change(screen.getByRole('combobox', { name: 'History window' }), {
      target: { value: '30' },
    });
    await screen.findByText(/From 3 weeks of finished cards: 3 a week on average/);
    expect(fetchFlow).toHaveBeenCalledWith(expect.anything(), 30);
  });

  it('offers Filter only for a board with a filter, and forecasts the cards it shows', async () => {
    tool(planWith());
    await screen.findByText('Forecasting 7 open cards');
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    await screen.findByText('Forecasting 1 open card');
    fireEvent.change(screen.getByRole('combobox', { name: 'Board to forecast' }), {
      target: { value: 'b2' },
    });
    expect(screen.queryByRole('button', { name: 'Filter' })).toBeNull();
    await screen.findByText('Forecasting 7 open cards');
  });

  it("forecasts a card's open children", async () => {
    tool(planWith());
    await screen.findByText('Forecasting 7 open cards');
    fireEvent.click(screen.getByRole('button', { name: 'Project' }));
    expect(
      screen.getByRole('combobox', { name: 'Card whose children to forecast' }).textContent,
    ).toContain(`Card ${project.key} (#${project.key})`);
    await screen.findByText('Forecasting 2 open cards');
  });

  it('answers How Many by a date, never more than are left', async () => {
    tool(planWith());
    await screen.findByText(/^85% likely by /);
    fireEvent.click(screen.getByRole('button', { name: 'How Many' }));
    expect(await screen.findByText(/^85% likely: (at least \d+ cards?|all 7 cards)$/)).toBeTruthy();
    expect(screen.getByText(/^50% likely: /)).toBeTruthy();
    // The Friday four weeks on, 15 January.
    expect(screen.getByText(`Forecasting 7 open cards by ${JAN_15}`)).toBeTruthy();
  });

  it('says plainly when there is not enough history, and shows no forecast', async () => {
    fetchFlow.mockResolvedValue(history(2));
    tool(planWith());
    await screen.findByText('Not enough finished work to forecast yet');
    expect(
      screen.getAllByText(
        /needs at least 3 weeks with a finished card in the last 90 days; this plan has 2\./,
      ).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/% likely/)).toBeNull();
    // Cards are done somewhere, so a longer history may answer: the controls stay.
    expect(screen.getAllByText(/or pick a longer history\./).length).toBeGreaterThan(0);
    expect(screen.getByRole('combobox', { name: 'History window' })).toBeTruthy();
  });

  it('shows only the message on a new plan with no finished card', async () => {
    fetchFlow.mockResolvedValue(history(0));
    tool(planWith({ items: new Map(open.map((c) => [c.id, c])) }));
    await screen.findByText('Not enough finished work to forecast yet');
    expect(
      screen.getAllByText(/this plan has 0\. Finish cards by moving them into a done column\.$/)
        .length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'When' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add to Dashboard' })).toBeNull();
  });

  it('says so for an Offline plan and a failed read, with Try Again', async () => {
    fetchFlow.mockResolvedValue('offline');
    tool(planWith());
    await screen.findByText('Forecast Needs a Cloud Plan');
    // Nothing can be answered: the message alone.
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Board' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add to Dashboard' })).toBeNull();
    cleanup();
    fetchFlow.mockRejectedValueOnce(new Error('down'));
    tool(planWith());
    await screen.findByText('Couldn’t Load History');
    fetchFlow.mockResolvedValue(history(8));
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await screen.findByText(/^85% likely by /);
  });

  it('says when nothing is left, and when there is nothing to forecast at all', async () => {
    const allDone = planWith({
      items: new Map([card('done'), card('done')].map((c) => [c.id, c])),
    });
    tool(allDone);
    await screen.findByText('Nothing left to forecast');
    cleanup();
    tool(planWith({ items: new Map() }), [dashTab]);
    expect(screen.getByText('Nothing to forecast yet')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add to Dashboard' })).toBeNull();
  });

  it('lets an Editor add it to a dashboard, and no one else', async () => {
    addViewToDashboard.mockReturnValue('t3');
    tool(planWith());
    await screen.findByText(/^85% likely by /);
    const pick = screen.getByRole('combobox', { name: 'Dashboard to add the forecast to' });
    expect(
      within(pick)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Overview', 'New Dashboard Tab']);
    fireEvent.change(screen.getByRole('combobox', { name: 'History window' }), {
      target: { value: '180' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add to Dashboard' }));
    expect(addViewToDashboard).toHaveBeenCalledWith(
      {
        view: 'forecast',
        forecast: { scope: 'board', board: 'b1', question: 'when' },
        rangeDays: 180,
      },
      't3',
      'Forecast',
    );
    expect(toast.action).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Forecast added to Overview' }),
    );
    toast.action.mock.calls[0]![0].actions[0]!.onSelect();
    expect(setActiveId).toHaveBeenCalledWith('t3');

    // A new Dashboard tab, and a dashboard that takes no row.
    fireEvent.change(pick, { target: { value: '' } });
    addViewToDashboard.mockReturnValue(null);
    fireEvent.click(screen.getByRole('button', { name: 'Add to Dashboard' }));
    expect(addViewToDashboard).toHaveBeenLastCalledWith(expect.anything(), null, 'Forecast');
    expect(toast.error).toHaveBeenCalled();

    cleanup();
    tool(planWith({ canEdit: false }));
    await screen.findByText(/^85% likely by /);
    expect(screen.queryByRole('button', { name: 'Add to Dashboard' })).toBeNull();
  });

  it('keeps How Many and its day on the widget it adds', async () => {
    addViewToDashboard.mockReturnValue('new');
    tool(planWith());
    await screen.findByText(/^85% likely by /);
    fireEvent.click(screen.getByRole('button', { name: 'How Many' }));
    await screen.findByText(/^85% likely: /);
    fireEvent.click(screen.getByRole('button', { name: 'Add to Dashboard' }));
    expect(addViewToDashboard.mock.calls[0]![0]).toEqual({
      view: 'forecast',
      forecast: { scope: 'board', board: 'b1', question: 'how-many', by: '2027-01-15' },
    });
    expect(toast.action).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Forecast added to Forecast' }),
    );
  });

  it('steps the chart by keys, saying each week', async () => {
    tool(planWith());
    const chart = await screen.findByRole('group', { name: /^Likelihood by date/ });
    fireEvent.keyDown(chart, { key: 'Home' });
    expect(
      screen.getByText(new RegExp(`^By ${re(DEC_25)}: \\d+% likely$`), { selector: '[aria-live]' }),
    ).toBeTruthy();
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(
      screen.getByText(new RegExp(`^By ${re(JAN_1)}: \\d+% likely$`), { selector: '[aria-live]' }),
    ).toBeTruthy();
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    fireEvent.keyDown(chart, { key: 'End' });
    fireEvent.keyDown(chart, { key: 'a' });
    expect(screen.getByText(/% likely$/, { selector: '[aria-live]' })).toBeTruthy();
    // Every week is read out from the list under it.
    const list = screen.getByRole('list', { name: 'Likelihood by week' });
    expect(within(list).getAllByRole('listitem').length).toBeGreaterThan(1);
    fireEvent.blur(chart);
    expect(document.querySelector('[aria-live]')!.textContent).toBe('');
  });

  it('is offered in Organise wherever a plan is open', () => {
    let item: ReturnType<typeof useForecastToolsItem> = null;
    function Probe({ has }: { has: boolean }) {
      item = useForecastToolsItem(has);
      return null;
    }
    render(<Probe has={false} />);
    expect(item).toBeNull();
    render(<Probe has />);
    expect(item).toMatchObject({ id: 'forecast', group: 'canvas', label: 'Forecast' });
  });
});

describe('Forecast published to Tools', () => {
  it('puts its row in Tools while a plan is open, its view loading inside Tools', async () => {
    let items: readonly { id: string; view?: (ctx: never) => ReactNode }[] = [];
    function Door() {
      items = useToolsDoorItems();
      return null;
    }
    const plan = planWith();
    const { rerender } = render(
      editor(
        <PlanProvider value={plan}>
          <ForecastToolsPublisher />
          <Door />
        </PlanProvider>,
      ),
    );
    const row = items.find((i) => i.id === 'forecast');
    expect(row).toBeTruthy();
    rerender(editor(<PlanProvider value={plan}>{row!.view!({} as never)}</PlanProvider>));
    await screen.findByText(/^85% likely by /);
    rerender(
      editor(
        <PlanProvider value={undefined}>
          <ForecastToolsPublisher />
          <Door />
        </PlanProvider>,
      ),
    );
    expect(items.find((i) => i.id === 'forecast')).toBeUndefined();
  });

  it('names the week under the pointer', async () => {
    tool(planWith());
    const chart = await screen.findByRole('group', { name: /^Likelihood by date/ });
    const svg = chart.querySelector('svg')!;
    const [, , w, h] = svg.getAttribute('viewBox')!.split(' ').map(Number);
    svg.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: w, height: h, right: w, bottom: h, x: 0, y: 0 }) as DOMRect;
    fireEvent.pointerMove(svg, { clientX: 40, clientY: 50 });
    expect(
      screen.getByText(new RegExp(`^By ${re(DEC_25)}: \\d+% likely$`), { selector: '[aria-live]' }),
    ).toBeTruthy();
    fireEvent.pointerMove(svg, { clientX: 2, clientY: 50 });
    fireEvent.pointerLeave(svg);
    expect(document.querySelector('[aria-live]')!.textContent).toBe('');
  });
});

describe('the Forecast widget', () => {
  it('says the answer under its header and draws the chart, live as cards move', async () => {
    const plan = planWith();
    widget(plan, { forecast: { scope: 'board', board: 'b1' } });
    expect(screen.getByText('Working out the forecast…')).toBeTruthy();
    await screen.findByText(/^85% likely by .+ · 50% by /);
    expect(screen.getByText('Forecast · Last 90 Days')).toBeTruthy();
    expect(screen.getByRole('group', { name: /^Likelihood by date/ })).toBeTruthy();
  });

  it('keeps How Many and its window', async () => {
    widget(planWith(), {
      rangeDays: 30,
      forecast: { scope: 'board', board: 'b2', question: 'how-many', by: '2027-01-15' },
    });
    await screen.findByText(new RegExp(`^85% likely: at least \\d+ · 50%: \\d+ by ${re(JAN_15)}$`));
    expect(screen.getByText('Forecast · Last 30 Days')).toBeTruthy();
  });

  it('says when its board is gone, the history is thin, or a day is too near', async () => {
    widget(planWith(), { forecast: { scope: 'board', board: 'gone' } });
    await screen.findByText('This forecast’s board is gone');
    cleanup();
    widget(planWith(), { forecast: { scope: 'project', project: 'gone' } });
    await screen.findByText('This forecast’s card is gone');
    cleanup();
    widget(planWith(), {
      forecast: { scope: 'board', board: 'b1', question: 'how-many', by: '2026-12-20' },
    });
    await screen.findByText('Pick a date at least a week away.');
    cleanup();
    fetchFlow.mockResolvedValue(history(1));
    widget(planWith(), { forecast: { scope: 'board', board: 'b1' } });
    await screen.findByText('Not enough finished work to forecast yet');
  });

  it('offers Try Again on a failed read, and reads nothing outside a plan', async () => {
    fetchFlow.mockRejectedValueOnce(new Error('down'));
    widget(planWith(), { forecast: { scope: 'board', board: 'b1' } });
    await screen.findByText('Couldn’t Load History');
    fetchFlow.mockResolvedValue(history(8));
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await screen.findByText(/^85% likely by /);
    cleanup();
    widget(undefined, {});
    expect(screen.getByText('Open the plan to see the forecast.')).toBeTruthy();
  });
});
