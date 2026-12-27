// The capture tray's keys (extension.md "Capture"): Escape closes the capture, or drops the label being typed; Enter
// keeps the label. A key that finishes or drops an input method's word (Japanese, Chinese, Korean) is the word's
// alone: it neither ends the label early nor closes the capture under it.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetChrome } from '../../test/setup';

const rpc = vi.hoisted(() => ({
  places: vi.fn(async () => []),
  send: vi.fn(),
  summarise: vi.fn(async () => ''),
  signIn: vi.fn(),
}));
vi.mock('../../ui/rpc', () => ({ rpc }));

import { CaptureTray } from './CaptureTray';

const onClose = vi.fn();

beforeEach(() => {
  resetChrome();
  vi.clearAllMocks();
  const base = document.createElement('canvas');
  base.width = 400;
  base.height = 300;
  render(
    <CaptureTray
      appearance="light"
      base={base}
      area={{ x: 0, y: 0, w: 400, h: 300 }}
      page={{ title: 'Pricing', url: 'https://www.northwind.example/', text: '', selection: false }}
      onClose={onClose}
      onSaved={vi.fn()}
    />,
  );
});
afterEach(cleanup);

const undo = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Undo' });

// The Text tool, and a label opened on the capture with `text` in it.
function label(text: string): HTMLInputElement {
  fireEvent.click(screen.getByRole('button', { name: 'Text' }));
  fireEvent.pointerDown(screen.getByLabelText(/^The capture\./), { button: 0 });
  const field = screen.getByLabelText<HTMLInputElement>('Label text');
  fireEvent.change(field, { target: { value: text } });
  return field;
}

describe('CaptureTray keys', () => {
  it('leaves Escape to an input method’s word, then closes on the next one', () => {
    const dialog = screen.getByRole('dialog', { name: 'Capture' });
    fireEvent.keyDown(dialog, { key: 'Escape', isComposing: true });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('leaves Enter to an input method’s word in a label, then keeps the label on the next one', () => {
    const field = label('価格');
    fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
    expect(screen.getByLabelText('Label text')).toBe(field);
    expect(undo().disabled).toBe(true);
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(screen.queryByLabelText('Label text')).toBeNull();
    expect(undo().disabled).toBe(false);
  });

  it('keeps the label being typed when the next one is started elsewhere', () => {
    const first = label('Too slow');
    fireEvent.pointerDown(screen.getByLabelText(/^The capture\./), {
      button: 0,
      clientX: 90,
      clientY: 40,
    });
    const second = screen.getByLabelText<HTMLInputElement>('Label text');
    expect(second).not.toBe(first);
    expect(second.value).toBe('');
    expect(undo().disabled).toBe(false);
  });

  it('leaves Escape to the word in a label, then drops the label and never the capture', () => {
    const field = label('価格');
    fireEvent.keyDown(field, { key: 'Escape', isComposing: true });
    expect(screen.getByLabelText('Label text')).toBe(field);
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(screen.queryByLabelText('Label text')).toBeNull();
    expect(undo().disabled).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });
});
