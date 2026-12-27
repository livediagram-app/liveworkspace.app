// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { ArrowLabelLayout } from '@liveworkspace/element-model/arrow-label-layout';
import { ArrowLabel } from './ArrowLabel';

// liveworkspace/docs/specs/011-workbench/label-editor.md "Someone else's change under an open editor".
it("an arrow's label left untouched keeps what somebody else wrote on it meanwhile", () => {
  const onCommit = vi.fn();
  const layout = {
    center: { x: 0, y: 0 },
    width: 40,
    height: 16,
    lines: ['Yes'],
    fontPx: 12,
    lineHeightPx: 16,
  } as unknown as ArrowLabelLayout;
  const label = (text: string) => (
    <svg>
      <ArrowLabel layout={layout} text={text} color="#000" isEditing onCommit={onCommit} />
    </svg>
  );
  const { rerender } = render(label('Yes'));
  rerender(label('Theirs'));
  fireEvent.blur(screen.getByLabelText('Arrow label'));
  expect(onCommit).toHaveBeenLastCalledWith('Theirs');
  fireEvent.change(screen.getByLabelText('Arrow label'), { target: { value: ' Mine ' } });
  fireEvent.blur(screen.getByLabelText('Arrow label'));
  expect(onCommit).toHaveBeenLastCalledWith('Mine');
});
