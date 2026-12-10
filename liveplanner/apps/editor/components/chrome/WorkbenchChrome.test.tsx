// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WorkbenchReconnectLine as SharedReconnectLine } from '@liveworkspace/workbench/components/chrome/WorkbenchChrome';
import { WorkbenchBackButton, WorkbenchOpenLink, WorkbenchReconnectLine } from './WorkbenchChrome';

// liveplanner's binding of the one workbench chrome (@liveworkspace/workbench, tested there in full;
// docs/specs/013-workspace/blueprints/workbench-embeds.md "Presentation and UX"): its name, its item, and where Back sits.

describe('WorkbenchOpenLink', () => {
  it('opens the plan in liveplanner, in a new tab', async () => {
    render(<WorkbenchOpenLink href="/project/doc%201" labelled />);

    const link = screen.getByRole('link', { name: 'Open in liveplanner (opens in a new tab)' });
    expect(link.getAttribute('href')).toBe('/project/doc%201');
    expect(link.textContent).toBe('Open in liveplanner');
    fireEvent.focus(link);
    expect(await screen.findByText('Opens this plan in a full tab.')).toBeTruthy();
  });
});

describe('WorkbenchBackButton', () => {
  it('is the tab bar’s first control, labelled like its neighbours, not a canvas card', () => {
    const onBack = vi.fn();
    render(<WorkbenchBackButton onBack={onBack} backTitle="Minigames" labelled />);

    const back = screen.getByRole('button', { name: 'Back to Minigames' });
    fireEvent.click(back);
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(back.textContent).toBe('Back');
    expect(back.className).toContain('min-w-7');
    expect(back.closest('[data-toolbar-menu]')).toBeNull();
  });
});

describe('WorkbenchReconnectLine', () => {
  it('is the shared line', () => {
    expect(WorkbenchReconnectLine).toBe(SharedReconnectLine);
  });
});
