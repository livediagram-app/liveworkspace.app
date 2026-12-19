// @vitest-environment jsdom
// A tool that hugs its body on a phone (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Hugging its body on a
// phone"): in the drawer it takes only its body's height, where any other tool keeps the list's floor.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { resetDialogSlot } from '@liveworkspace/ui';

vi.mock('../../hooks/ui/useIsMobileViewport', () => ({ useIsMobileViewport: () => true }));

import { ChromeToolsMenu, type ChromeToolsItem } from './ChromeToolsMenu';

afterEach(() => {
  cleanup();
  resetDialogSlot();
});

const tool = (id: string, hug: boolean): ChromeToolsItem => ({
  id,
  group: 'canvas',
  label: id,
  description: `${id} line.`,
  icon: <svg />,
  hug,
  view: () => <p>{id} body</p>,
  onSelect: vi.fn(),
});

const open = async (id: string) => {
  render(<ChromeToolsMenu app="livediagram" items={[tool('Check', true), tool('Other', false)]} />);
  fireEvent.click(screen.getByRole('button', { name: /^Tools/ }));
  fireEvent.click(document.querySelector<HTMLElement>(`[data-tools-item="${id}"]`)!);
  await screen.findByText(`${id} body`);
  return {
    panel: document.querySelector<HTMLElement>('[data-tools-popover]')!,
    view: document.querySelector<HTMLElement>('[data-tools-view]')!,
  };
};

it('gives a hug tool only its body’s height in the drawer', async () => {
  const { panel, view } = await open('Check');
  expect(panel.className).not.toContain('min-h-[min(500px');
  expect(view.className).not.toContain('min-h-[calc(');
  expect(view.style.minHeight).toBe('');
});

it('keeps the drawer’s floor for any other tool', async () => {
  const { panel, view } = await open('Other');
  expect(panel.className).toContain('min-h-[min(500px');
  expect(view.className).toContain('min-h-[calc(');
});
