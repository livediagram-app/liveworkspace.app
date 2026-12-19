// @vitest-environment jsdom
// Configure Chart (docs/specs/026-plan/configure.md "Chart presets"): presets over a chart's Fine-Tune tiles.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ITEM_TYPES } from '@liveplanner/items';
import type { PlanViewRef } from '@liveplanner/project';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
const plan: Record<string, unknown> = {};
let noPlan = false;
vi.mock('../PlanContext', () => ({ usePlan: () => (noPlan ? null : plan) }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const setup = vi.hoisted(() => vi.fn());
vi.mock('../track-board-setup', () => ({
  trackSetup: (p: string) => {
    setup(p);
  },
}));

const { PlanViewConfigure } = await import('./PlanViewConfigure');

afterEach(() => {
  cleanup();
  setup.mockReset();
  noPlan = false;
});

const dated = ITEM_TYPES.map((t) =>
  t.id === 'task' ? { ...t, fields: [...t.fields, 'start'] } : t,
);
function show(stored: PlanViewRef) {
  for (const key of Object.keys(plan)) delete plan[key];
  const updateView = vi.fn();
  Object.assign(plan, {
    canEdit: true,
    types: dated,
    updateView,
    items: new Map(),
    statusNames: new Map([['todo', 'To Do']]),
    statusPhases: new Map([['todo', 'todo']]),
  });
  const onClose = vi.fn();
  render(<PlanViewConfigure elementId="chart" stored={stored} onClose={onClose} />);
  return { updateView, onClose };
}
const preset = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });
const presetNames = () =>
  screen
    .queryByRole('region', { name: 'Suggested for This Chart' })
    ?.querySelectorAll('button[aria-pressed]').length ?? 0;

describe('Configure Chart', () => {
  it('offers a grouping chart its groupings, marks the current one, and applies each as one change', () => {
    const { updateView } = show({ view: 'workload' });
    expect(screen.getByRole('dialog', { name: 'Configure Chart' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^No Swimlanes/ })).toBeNull();
    expect(presetNames()).toBe(3);
    expect(preset('By Person').getAttribute('aria-pressed')).toBe('true');
    for (const [name, id] of [
      ['By Priority', 'priority'],
      ['By Card Type', 'types'],
      ['By Person', 'people'],
    ] as const) {
      updateView.mockClear();
      fireEvent.click(preset(name));
      expect(updateView).toHaveBeenCalledOnce();
      expect(setup).toHaveBeenLastCalledWith(`Preset.Chart.${id}`);
    }
    expect(updateView.mock.calls[0]![1]).toMatchObject({ view: 'workload' });
  });

  it('offers a Gantt chart No Swimlanes first, marked while it has none, and sets swimlanes', () => {
    const { updateView } = show({ view: 'gantt', swimlaneBy: 'priority' });
    expect(preset('By Priority').getAttribute('aria-pressed')).toBe('true');
    const none = preset('No Swimlanes');
    expect(none.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(none);
    expect(updateView).toHaveBeenCalledOnce();
    expect(updateView.mock.calls[0]![1]).not.toHaveProperty('swimlaneBy', 'priority');
    expect(setup).toHaveBeenCalledWith('Preset.Chart.none');
    cleanup();
    show({ view: 'gantt' });
    expect(preset('No Swimlanes').getAttribute('aria-pressed')).toBe('true');
  });

  it('offers no presets to a chart that neither groups nor has swimlanes, only its tiles', () => {
    show({ view: 'priority-matrix' });
    expect(screen.queryByRole('region', { name: /Suggested/ })).toBeNull();
    expect(screen.getByRole('region', { name: 'Fine-Tune' })).toBeTruthy();
  });

  it('fine-tunes a part in its popover, and closes', () => {
    const { onClose } = show({ view: 'gantt' });
    const tile = screen.getByRole('button', { name: /^Card Types/ });
    expect(tile.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(tile);
    expect(tile.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('checkbox', { name: 'Task' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Close/ }));
    expect(onClose).toHaveBeenCalled();
  });

  it('draws nothing without a plan', () => {
    noPlan = true;
    const { container } = render(
      <PlanViewConfigure elementId="chart" stored={{ view: 'gantt' }} onClose={() => {}} />,
    );
    expect(container.innerHTML).toBe('');
  });
});
