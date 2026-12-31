// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { onLeaveSave } from '@liveworkspace/workbench/lib/page-leave';
import { registerOpenEdit } from '@liveworkspace/workbench/lib/open-edit';
import { registerSettle } from '@liveworkspace/workbench/lib/settle';
import { settleWork } from './settle-work';

// Everything in hand settled before a diagram locks (github-diagrams.md "Unsaved when it locks").

const at = (type: string, x: number, over: PointerEventInit = {}) =>
  new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, clientX: x, ...over });

afterEach(() => {
  window.dispatchEvent(at('pointerup', 0));
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('settleWork', () => {
  it('releases a drag where the pointer is, once, then takes off what is shown, then commits the typing', () => {
    const order: string[] = [];
    const el = document.body.appendChild(document.createElement('div'));
    const up = vi.fn((e: PointerEvent) => void order.push(`up ${e.clientX}`));
    window.addEventListener('pointerup', up);
    const offs = [
      registerSettle(() => void order.push('preview')),
      registerOpenEdit(() => void order.push('label')),
      onLeaveSave(() => void order.push('field')),
    ];
    el.dispatchEvent(at('pointerdown', 10));
    window.dispatchEvent(at('pointermove', 60));
    settleWork();
    expect(order).toEqual(['up 60', 'preview', 'label', 'field']);
    settleWork();
    expect(up).toHaveBeenCalledTimes(1);
    for (const off of offs) off();
    window.removeEventListener('pointerup', up);
  });

  it('reaches the window from an element redrawn since, and leaves a second finger alone', () => {
    const el = document.body.appendChild(document.createElement('div'));
    const up = vi.fn();
    window.addEventListener('pointerup', up);
    el.dispatchEvent(at('pointerdown', 10));
    window.dispatchEvent(at('pointermove', 90, { isPrimary: false }));
    el.remove();
    settleWork();
    expect(up).toHaveBeenCalledTimes(1);
    expect((up.mock.calls[0]![0] as PointerEvent).clientX).toBe(10);
    window.removeEventListener('pointerup', up);
  });

  it('answers with the words that had nowhere to go', () => {
    const offs = [registerSettle(() => ' Half a form '), registerSettle(() => '  ')];
    expect(settleWork()).toEqual(['Half a form']);
    for (const off of offs) off();
    expect(settleWork()).toEqual([]);
  });

  it('one that fails stops none of the rest', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const typed = vi.fn();
    const offs = [
      registerSettle(() => {
        throw new Error('no');
      }),
      registerOpenEdit(typed),
    ];
    settleWork();
    expect(typed).toHaveBeenCalled();
    for (const off of offs) off();
  });
});
