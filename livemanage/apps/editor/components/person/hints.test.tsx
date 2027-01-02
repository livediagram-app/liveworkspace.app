// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FULL, onScreen } from '@/test/on-screen';
import { GlyphButton, Whose } from './bits';
import { WriteWithAi } from './WriteWithAi';

// A control with no name on screen shows its name in the shared tooltip, never in the browser's own (person-page.md).
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
function hintOf(ui: ReactElement, control: () => HTMLElement) {
  render(ui);
  expect(control().title).toBe('');
  fireEvent.pointerEnter(control(), { pointerType: 'mouse' });
  act(() => void vi.advanceTimersByTime(1000));
  return screen.getByRole('tooltip').textContent;
}

it('names an icon button in the shared tooltip', () => {
  const button = () => screen.getByRole('button', { name: 'Delete Action' });
  expect(hintOf(<GlyphButton label="Delete Action">x</GlyphButton>, button)).toBe('Delete Action');
});

it('names the person behind two initials', () => {
  const disc = () => screen.getByRole('img', { name: 'For Priya Nair' });
  expect(hintOf(<Whose name="Priya Nair" theirs />, disc)).toBe('Priya Nair');
});

it('says what Generate With AI sends, without a browser tooltip or a warning', () => {
  const warn = vi.spyOn(console, 'warn');
  const button = () => screen.getByRole('button', { name: 'Generate Notes With AI' });
  const field = (
    <WriteWithAi field="meeting" name="Notes" text="rough words" onText={() => {}}>
      <textarea />
    </WriteWithAi>
  );
  onScreen(field, { file: FULL });
  fireEvent.pointerEnter(button(), { pointerType: 'mouse' });
  act(() => void vi.advanceTimersByTime(1000));
  expect(button().title).toBe('');
  expect(screen.getByRole('tooltip').textContent).toBe(
    'Generate With AI. Sends this form and their records.',
  );
  expect(warn).not.toHaveBeenCalled();
});
