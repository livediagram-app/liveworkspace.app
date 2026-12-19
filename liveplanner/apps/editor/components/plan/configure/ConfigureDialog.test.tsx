// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BoardSettingsSection } from '@/components/palette/PlanBoardMenuSection';
import { SlotSettings, type SlotSettingsValue } from '@/components/plan/dashboard/slot-menu';
import { ConfigureDialog } from './ConfigureDialog';
import { ConfigurePresetCard } from './configure-parts';
import { sheetConfigureHeroArt } from './configure-hero-arts';

// docs/specs/026-plan/configure.md "The panel": the presets over Fine-Tune, each section a tile whose controls open in
// a popover pointing at it; the one section of Configure Slot shown in place.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
vi.mock('@/components/plan/PlanContext', () => ({ usePlan: () => null }));
const viewport = vi.hoisted(() => ({ phone: false }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => viewport.phone,
}));
afterEach(() => {
  cleanup();
  viewport.phone = false;
});

function Sections() {
  const [open, setOpen] = useState<string | null>(null);
  const section = (id: string) => ({
    open: open === id,
    onToggle: () => setOpen((s) => (s === id ? null : id)),
  });
  return (
    <>
      <BoardSettingsSection
        title="Freeze"
        icon={null}
        summary="1 row, no columns"
        {...section('f')}
      >
        <p>Frozen Rows</p>
      </BoardSettingsSection>
      <BoardSettingsSection
        title="Cells"
        icon={null}
        summary="Default"
        width={340}
        {...section('c')}
      >
        <p>Cell Size</p>
      </BoardSettingsSection>
    </>
  );
}

describe('ConfigureDialog', () => {
  it('titles itself for its kind, lists presets, and draws each section as a tile', async () => {
    const pick = vi.fn();
    render(
      <ConfigureDialog
        kind="Sheet"
        subtitle="Start from a set-up."
        hero={sheetConfigureHeroArt}
        onClose={() => {}}
        presets={[
          <ConfigurePresetCard
            key="a"
            title="Tracker"
            detail="Compact cells."
            reason="Your header is row 4"
            active
            art={(className) => <span data-testid="art" className={className} />}
            onPick={pick}
          />,
        ]}
      >
        <Sections />
      </ConfigureDialog>,
    );
    expect(screen.getByRole('dialog', { name: 'Configure Sheet' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Suggested for This Sheet' })).toBeTruthy();
    const preset = screen.getByRole('button', { name: /Tracker/ });
    expect(preset.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('art').className).toContain('ring-brand-400');
    expect(screen.getByText('Your header is row 4')).toBeTruthy();
    fireEvent.click(preset);
    expect(pick).toHaveBeenCalledOnce();
    // Fine-Tune: a tile each, saying how it stands, nothing open yet.
    const freeze = screen.getByRole('button', { name: /Freeze/ });
    expect(freeze.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByText('1 row, no columns')).toBeTruthy();
    expect(screen.queryByText('Frozen Rows')).toBeNull();
    fireEvent.click(freeze);
    expect(await screen.findByText('Frozen Rows')).toBeTruthy();
    expect(freeze.getAttribute('aria-expanded')).toBe('true');
    // Pressed again, it closes its popover.
    fireEvent.click(freeze);
    expect(screen.queryByText('Frozen Rows')).toBeNull();
  });

  it('opens a tile as a bottom sheet on a phone, headed by its name', async () => {
    viewport.phone = true;
    render(
      <ConfigureDialog kind="Sheet" subtitle="s" hero={sheetConfigureHeroArt} onClose={() => {}}>
        <Sections />
      </ConfigureDialog>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Freeze/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Freeze' });
    expect(sheet.textContent).toContain('Frozen Rows');
    expect(document.querySelector('[data-anchored-popover]')).toBeNull();
  });

  it('leaves the presets out when there are none', () => {
    render(
      <ConfigureDialog kind="Chart" subtitle="s" hero={sheetConfigureHeroArt} onClose={() => {}}>
        <Sections />
      </ConfigureDialog>,
    );
    expect(screen.queryByRole('region', { name: /Suggested/ })).toBeNull();
    expect(screen.getByRole('region', { name: 'Fine-Tune' })).toBeTruthy();
  });

  it('shows the one section of Configure Slot in place, under the slot toolbar', () => {
    const slot = {
      sections: () => null,
      cog: null,
      toolbar: () => <button type="button">Open Tab</button>,
    } satisfies SlotSettingsValue;
    render(
      <SlotSettings.Provider value={slot}>
        <ConfigureDialog
          kind="Slot"
          subtitle="s"
          hero={sheetConfigureHeroArt}
          inline
          before={<p>Style</p>}
          onClose={() => {}}
        >
          <BoardSettingsSection title="Slot" icon={null} open onToggle={() => {}}>
            <p>Add a Slot</p>
          </BoardSettingsSection>
        </ConfigureDialog>
      </SlotSettings.Provider>,
    );
    // The toolbar heads the panel as its own labelled group.
    const own = screen.getByRole('region', { name: 'Slot Actions' });
    // Named apart from the Add a Slot drawing's "This Slot" centre.
    expect(screen.queryByRole('region', { name: 'This Slot' })).toBeNull();
    expect(own.contains(screen.getByRole('button', { name: 'Open Tab' }))).toBe(true);
    expect(screen.getByText('Style')).toBeTruthy();
    expect(screen.getByText('Add a Slot')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Fine-Tune' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Slot/ })).toBeNull();
  });
});
