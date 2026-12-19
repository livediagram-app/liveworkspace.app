// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  dashboardFromPreset,
  setDashboardContent,
  type DashboardLayout,
} from '@liveplanner/project';
import { ToastProvider } from '@liveworkspace/ui/toast';
import type { PlanTabActions } from '@/hooks/plan/usePlanTabActions';
import { configurableKind, setConfiguring } from '@/hooks/plan/configure-store';
import { DashboardSettings } from './DashboardSettings';
import { maximisePlanElement, releasePlanElement } from '@/hooks/plan/maximised-plan';

// docs/specs/026-plan/plan-tabs.md "Dashboard Settings", docs/specs/026-plan/configure.md: Configure Dashboard, from the
// corner's Dashboard tool.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
afterEach(() => {
  act(() => setConfiguring(false));
  cleanup();
});

let n = 0;
const id = () => `id${n++}`;

function show(layout: DashboardLayout, canEdit = true) {
  let current = layout;
  const changeDashboard = vi.fn(
    (change: (l: DashboardLayout) => DashboardLayout, _kind: string, _opts?: unknown) => {
      const before = current;
      current = change(current);
      // Its Undo, as usePlanTabActions hands it back.
      return () => {
        current = before;
        return true;
      };
    },
  );
  const onRename = vi.fn();
  const canvas = document.createElement('div');
  document.body.appendChild(canvas);
  render(
    <ToastProvider>
      <DashboardSettings
        canvas={canvas}
        canEdit={canEdit}
        name="Overview"
        layout={layout}
        actions={{ changeDashboard } as unknown as PlanTabActions}
        onRename={onRename}
      />
    </ToastProvider>,
  );
  return { changeDashboard, onRename, now: () => current };
}
// The corner's Dashboard tool presses this.
const openCog = () => act(() => setConfiguring(true));
// A Fine-Tune tile: its title, then how it stands.
const openSection = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
const suggested = () => screen.queryByRole('region', { name: 'Suggested for This Dashboard' });

describe('Dashboard Settings', () => {
  it('gives an Editor the corner tool, and a Participant or Viewer none', () => {
    show(dashboardFromPreset('two-by-two', id), false);
    expect(configurableKind()).toBeNull();
    openCog();
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => setConfiguring(false));
    cleanup();
    show(dashboardFromPreset('two-by-two', id));
    expect(configurableKind()).toBe('dashboard');
    expect(screen.queryByRole('dialog')).toBeNull();
    openCog();
    expect(screen.getByRole('dialog', { name: 'Configure Dashboard' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show Me' })).toBeTruthy();
  });

  // configure.md "Dashboard presets": the layouts, only while starting over loses nothing.
  it('suggests the layouts while every slot is empty, marking the one it is', () => {
    show(dashboardFromPreset('two-by-two', id));
    openCog();
    const presets = within(suggested()!);
    expect(presets.getByRole('button', { name: /^Two by Two/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(presets.getByRole('button', { name: /^Focus/ }).getAttribute('aria-pressed')).toBe(
      'false',
    );
  });

  // A board maximised from a slot brings its own cog: the dashboard's Configure steps aside until it is restored.
  it('steps aside while a slot’s board is maximised over the page', () => {
    show(dashboardFromPreset('two-by-two', id));
    expect(configurableKind()).toBe('dashboard');
    act(() => maximisePlanElement('board-1'));
    expect(configurableKind()).toBeNull();
    act(() => releasePlanElement('board-1'));
    expect(configurableKind()).toBe('dashboard');
  });

  it('renames the tab from Name, trimmed, on Enter', () => {
    const { onRename } = show(dashboardFromPreset('two-by-two', id));
    openCog();
    openSection('Dashboard Setup');
    const field = screen.getByRole('textbox', { name: 'Name' });
    fireEvent.change(field, { target: { value: '  Q4 Review ' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onRename).toHaveBeenCalledWith('Q4 Review');
  });

  it('follows a rename made elsewhere while untouched, so leaving it renames nothing back', () => {
    const onRename = vi.fn();
    const canvas = document.createElement('div');
    document.body.appendChild(canvas);
    const layout = dashboardFromPreset('two-by-two', id);
    const props = {
      canvas,
      canEdit: true,
      layout,
      actions: { changeDashboard: vi.fn() } as unknown as PlanTabActions,
      onRename,
    };
    const { rerender } = render(<DashboardSettings {...props} name="Overview" />);
    openCog();
    openSection('Dashboard Setup');
    rerender(<DashboardSettings {...props} name="Q4 Review" />);
    const field = screen.getByRole('textbox', { name: 'Name' });
    expect((field as HTMLInputElement).value).toBe('Q4 Review');
    fireEvent.blur(field);
    expect(onRename).not.toHaveBeenCalled();
  });

  it('tints the page behind the slots, as a look change', () => {
    const s = show(dashboardFromPreset('two-by-two', id));
    openCog();
    openSection('Background');
    fireEvent.click(screen.getByRole('radio', { name: /Tinted/ }));
    expect(s.changeDashboard.mock.calls[0]![1]).toBe('DashboardLook');
    expect(s.now().background).toBe('tint');
  });

  it('adds a row, and starts over from a layout at once while every slot is empty', () => {
    const s = show(dashboardFromPreset('two-by-two', id));
    openCog();
    openSection('Dashboard Setup');
    fireEvent.click(screen.getByRole('button', { name: 'Add Row' }));
    expect(s.now().rows).toHaveLength(3);
    // Add Row closes Configure so the page can scroll to the new row (reveal-new-row.ts).
    expect(screen.queryByRole('button', { name: 'Add Row' })).toBeNull();
    openCog();
    fireEvent.click(within(suggested()!).getByRole('button', { name: /^Focus/ }));
    expect(s.now().rows.map((r) => r.slots.map((x) => x.span))).toEqual([[8, 4]]);
    expect(s.changeDashboard.mock.calls[1]![2]).toEqual({ prune: true });
  });

  // liveworkspace/docs/specs/022-interface-design/undo-not-confirm.md: no question; the toast's Undo puts it back.
  it('starts over or clears a dashboard that holds something at once, and Undo puts it back', async () => {
    const base = dashboardFromPreset('two-by-two', id);
    const held = setDashboardContent(base, base.rows[0]!.slots[0]!.id, {
      type: 'note',
      title: 'N',
      text: '',
    });
    const s = show(held);
    const holds = () =>
      s
        .now()
        .rows.flatMap((r) => r.slots)
        .some((x) => x.content);
    openCog();
    // Something in a slot: no presets, Layouts starts over instead.
    expect(suggested()).toBeNull();
    openSection('Layouts');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Focus/ }));
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(s.changeDashboard.mock.calls[0]![2]).toEqual({ prune: true });
    expect(screen.getByText('Started over as Focus.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo starting over' }));
    await act(async () => {});
    expect(s.now()).toBe(held);

    if (!screen.queryByRole('dialog', { name: 'Configure Dashboard' })) openCog();
    openSection('Dashboard Setup');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Clear Dashboard' }));
    });
    expect(s.changeDashboard.mock.calls[1]![1]).toBe('DashboardContent');
    expect(holds()).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Undo clearing the dashboard' }));
    await act(async () => {});
    expect(holds()).toBe(true);
  });
});
