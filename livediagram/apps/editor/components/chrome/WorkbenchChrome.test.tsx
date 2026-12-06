// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WorkbenchReconnectLine as SharedReconnectLine } from '@liveworkspace/workbench/components/chrome/WorkbenchChrome';
import { WorkbenchBackButton, WorkbenchOpenLink, WorkbenchReconnectLine } from './WorkbenchChrome';

// livediagram's binding of the one workbench chrome (@liveworkspace/workbench, tested there in full;
// docs/specs/013-workspace/blueprints/workbench-embeds.md "Presentation and UX"): its name, its item, and where Back sits.

describe('WorkbenchOpenLink', () => {
  it('opens the canvas in livediagram, in a new tab', async () => {
    render(<WorkbenchOpenLink href="/document/doc%201" labelled />);

    const link = screen.getByRole('link', { name: 'Open in livediagram (opens in a new tab)' });
    expect(link.getAttribute('href')).toBe('/document/doc%201');
    expect(link.textContent).toBe('Open in livediagram');
    fireEvent.focus(link);
    expect(await screen.findByText('Opens this canvas in a full tab.')).toBeTruthy();
  });
});

describe('WorkbenchBackButton', () => {
  it('is the canvas’s top-left card, livediagram’s own (its packed touch pads), the Header region for F6', () => {
    const onBack = vi.fn();
    render(<WorkbenchBackButton onBack={onBack} backTitle="Minigames" />);

    const back = screen.getByRole('button', { name: 'Back to Minigames' });
    fireEvent.click(back);
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(back.textContent).toBe('Back');
    const card = back.closest<HTMLElement>('[data-toolbar-menu]')!;
    expect(card.className).toContain('left-3 top-3');
    expect(card.dataset.region).toBe('header');
  });

  it('sits in the strip’s row on a phone, the glyph alone, in a row of its own stacking context', () => {
    render(<WorkbenchBackButton onBack={() => {}} backTitle="Minigames" inline />);

    const back = screen.getByRole('button', { name: 'Back to Minigames' });
    expect(back.textContent).toBe('');
    expect(back.closest<HTMLElement>('[data-toolbar-menu]')!.className).toContain('isolate');
  });
});

describe('WorkbenchReconnectLine', () => {
  it('is the shared line', () => {
    expect(WorkbenchReconnectLine).toBe(SharedReconnectLine);
  });
});
