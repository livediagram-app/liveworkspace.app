// @vitest-environment jsdom
// Send To's menu row (liveworkspace/docs/specs/004-index/send-to.md "Where it is"): drawn only while the editor's host
// offers Send To, a separator above it in the selection menu, and its press reads the selection, closes the menu,
// then asks for the dialog.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SendToMenuRow } from './SendToMenuRow';
import { onSendTo, type SendToAsk } from './send-to-entry';

afterEach(cleanup);

const ask = (): SendToAsk => ({ elements: [{ id: 'a', type: 'sticky', label: 'Hire' }] });

describe('SendToMenuRow', () => {
  it('draws nothing without a host', () => {
    const { container } = render(<SendToMenuRow ask={ask} onClose={() => {}} />);
    expect(container.innerHTML).toBe('');
  });

  it('closes the menu, then asks for the dialog with the selection', () => {
    const order: string[] = [];
    const off = onSendTo((asked) => order.push(`open ${asked.elements[0]!.id}`));
    const onClose = vi.fn(() => order.push('close'));
    render(<SendToMenuRow ask={ask} onClose={onClose} />);
    const row = screen.getByRole('button', { name: 'Send To' });
    expect(row.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(row);
    expect(order).toEqual(['close', 'open a']);
    off();
  });

  // Each rule drawn above the row: a separator, or a section's own top hairline.
  const rulesAbove = (container: HTMLElement) =>
    [...container.children].filter(
      (el) => el.getAttribute('role') === 'separator' || /\bborder-t\b/.test(el.className),
    ).length;

  it('puts exactly one rule above it in the selection menu, the group separator', () => {
    const off = onSendTo(() => {});
    const { container, rerender } = render(<SendToMenuRow ask={ask} onClose={() => {}} />);
    // The element menu: its own hairline, as its neighbours in the collaboration group.
    expect(rulesAbove(container)).toBe(1);
    expect(container.querySelector('[role="separator"]')).toBeNull();
    rerender(<SendToMenuRow ask={ask} onClose={() => {}} group />);
    // The selection menu: the group's separator and no second hairline (Work Tracker 1676).
    expect(rulesAbove(container)).toBe(1);
    expect(container.firstElementChild!.getAttribute('role')).toBe('separator');
    off();
  });

  it('leaves no dangling separator where it is not drawn', () => {
    const { container } = render(<SendToMenuRow ask={ask} onClose={() => {}} group />);
    expect(container.innerHTML).toBe('');
  });
});
