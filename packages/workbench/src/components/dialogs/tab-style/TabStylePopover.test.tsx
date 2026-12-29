// @vitest-environment jsdom
// The Style popover's frame on its own (liveworkspace/docs/specs/011-workbench/tab-style.md "The frame on its own"):
// the pass-through kind livesites' Style wears, which catches nothing behind it and closes on a press outside it but
// not on one inside it (a portaled picker included) or on what it is kept open on, and its Escape switch. The modal
// kind is driven through TabStyleDialog.test.tsx.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { anyModalOpen } from '../../../lib/modal-guard';
import { TabStylePopover } from './TabStylePopover';

afterEach(cleanup);

function open(props: Partial<Parameters<typeof TabStylePopover>[0]> = {}) {
  const onClose = vi.fn();
  const view = render(
    <TabStylePopover label="Style" title="Style" onClose={onClose} {...props}>
      <button type="button">Inside</button>
      {createPortal(<button type="button">Portaled</button>, document.body)}
    </TabStylePopover>,
  );
  return { onClose, ...view };
}

describe('the pass-through popover', () => {
  it('catches nothing, quiets no keys, and closes on a press outside it alone', () => {
    const keep = document.createElement('div');
    keep.setAttribute('data-keep', '');
    keep.innerHTML = '<button>Undo</button>';
    const work = document.createElement('div');
    document.body.append(keep, work);
    const { onClose } = open({ passThrough: { keepOpenOn: '[data-keep]' } });
    const dialog = screen.getByRole('dialog', { name: 'Style' });
    expect(dialog.getAttribute('aria-modal')).toBeNull();
    expect(dialog.parentElement!.className).toContain('pointer-events-none');
    expect(anyModalOpen()).toBe(false);
    // A press inside it, in a picker it portals, on what keeps it open, or a click on its layer: none closes it.
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Inside' }));
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Portaled' }));
    fireEvent.pointerDown(keep.firstElementChild!);
    fireEvent.click(dialog.parentElement!);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(work);
    expect(onClose).toHaveBeenCalledTimes(1);
    keep.remove();
    work.remove();
  });

  it('keeps open on nothing else when it names nothing', () => {
    const work = document.createElement('div');
    document.body.append(work);
    const { onClose } = open({ passThrough: { keepOpenOn: '' } });
    fireEvent.pointerDown(work);
    expect(onClose).toHaveBeenCalledTimes(1);
    work.remove();
  });

  it('leaves Escape to the product when asked', () => {
    const { onClose } = open({ passThrough: { keepOpenOn: '' }, escape: false });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('is modal by default: the guard holds and a press outside reaches only its catcher', () => {
    const work = document.createElement('div');
    document.body.append(work);
    const { onClose } = open({ onBack: vi.fn(), backLabel: 'Back to Style' });
    expect(anyModalOpen()).toBe(true);
    expect(screen.getByRole('dialog', { name: 'Style' }).getAttribute('aria-modal')).toBe('true');
    fireEvent.pointerDown(work);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Back to Style' })).toBeTruthy();
    work.remove();
  });
});
