// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WorkbenchReconnectLine as SharedReconnectLine } from '@liveworkspace/workbench/components/chrome/WorkbenchChrome';
import { WorkbenchBackButton, WorkbenchOpenLink, WorkbenchReconnectLine } from './WorkbenchChrome';

// liveknowledge's binding of the one workbench chrome (@liveworkspace/workbench, tested there in full;
// docs/specs/013-workspace/blueprints/workbench-embeds.md "Presentation and UX"): its name, its item, and where Back sits.

describe('WorkbenchOpenLink', () => {
  it('opens the knowledgebase in liveknowledge, in a new tab', async () => {
    render(<WorkbenchOpenLink href="/document/doc%201" labelled />);

    const link = screen.getByRole('link', { name: 'Open in liveknowledge (opens in a new tab)' });
    expect(link.getAttribute('href')).toBe('/document/doc%201');
    expect(link.textContent).toBe('Open in liveknowledge');
    fireEvent.focus(link);
    expect(await screen.findByText('Opens this knowledgebase in a full tab.')).toBeTruthy();
  });
});

describe('WorkbenchBackButton', () => {
  it('is the canvas’s top-left card, the Header region for F6', () => {
    const onBack = vi.fn();
    render(<WorkbenchBackButton onBack={onBack} backTitle="Minigames" />);

    const back = screen.getByRole('button', { name: 'Back to Minigames' });
    fireEvent.click(back);
    expect(onBack).toHaveBeenCalledTimes(1);
    const card = back.closest<HTMLElement>('[data-toolbar-menu]')!;
    expect(card.className).toContain('left-3 top-3');
    expect(card.dataset.region).toBe('header');
  });

  // docs/specs/007-editor/pages-mode.md "Joined to the menu box": a frame's Back takes the row as the menu box does.
  it('heads the docked Contents sidebar as the menu box does', () => {
    render(<WorkbenchBackButton onBack={() => {}} backTitle="Minigames" joinedWidth={236} />);

    const card = document.querySelector<HTMLElement>('[data-toolbar-menu]')!;
    expect(card.hasAttribute('data-menu-joined')).toBe(true);
    expect(card.style.width).toBe('216px');
  });
});

describe('WorkbenchReconnectLine', () => {
  it('is the shared line', () => {
    expect(WorkbenchReconnectLine).toBe(SharedReconnectLine);
  });
});
