// @vitest-environment jsdom
// The rich-text toolbar's text colour, a colour well that used to be the OS colour input, now the one colour picker
// (docs/specs/004-interface-design/colour-picker.md).
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { penColourHex } from '@livehuddle/document';
import { RichTextToolbar } from '@/components/canvas/RichTextToolbar';

describe('the rich-text toolbar', () => {
  it('colours the selection from the picker without stealing focus on press', () => {
    const onColor = vi.fn();
    render(
      <RichTextToolbar
        active={
          {
            bold: false,
            italic: false,
            underline: false,
            strikethrough: false,
            heading: null,
            color: undefined,
          } as never
        }
        alignX="center"
        alignY="middle"
        onToggle={vi.fn()}
        onApplyList={vi.fn()}
        onApplyHeading={vi.fn()}
        listStyle={'none'}
        onColor={onColor}
        onSetAlign={vi.fn()}
      />,
    );
    const trigger = screen.getByRole('button', { name: 'Text colour' });
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    trigger.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: 'Violet' }));
    expect(onColor).toHaveBeenCalledWith(penColourHex('violet', 'light'));
  });
});
