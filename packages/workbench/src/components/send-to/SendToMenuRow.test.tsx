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

  it('puts a separator above it in the selection menu', () => {
    const off = onSendTo(() => {});
    const { container, rerender } = render(<SendToMenuRow ask={ask} onClose={() => {}} />);
    const alone = container.childElementCount;
    rerender(<SendToMenuRow ask={ask} onClose={() => {}} group />);
    expect(container.childElementCount).toBe(alone + 1);
    off();
  });
});
