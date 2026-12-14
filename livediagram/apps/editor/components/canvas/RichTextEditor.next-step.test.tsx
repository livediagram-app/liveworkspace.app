// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type ShapeElement } from '@livediagram/document';
import { MindGrowProvider } from './MindGrowContext';
import { renderLabel } from './element-labels';

// docs/specs/008-canvas/canvas-and-palette.md "Next Step": Tab in the label editor of a shape that takes a Next Step
// keeps the label and adds the next step, so a flow is built with Tab and typing alone (Work Tracker 1640).

const step: ShapeElement = { ...createShape('square', 0, 0), id: 'step', label: 'Plan' };

function editing(can: boolean) {
  const add = vi.fn();
  const grow = vi.fn();
  const onCommit = vi.fn<Parameters<typeof renderLabel>[7]>();
  render(
    <MindGrowProvider value={{ grow, abandon: () => false, nextStep: { can: () => can, add } }}>
      {renderLabel(
        step,
        step.label ?? '',
        'md',
        'center',
        'middle',
        8,
        true,
        onCommit,
        () => {},
        true,
      )}
    </MindGrowProvider>,
  );
  return { add, grow, onCommit, editor: screen.getByRole('textbox') };
}

const press = (editor: HTMLElement, key: string, init: { shiftKey?: boolean } = {}) => {
  let notPrevented!: boolean;
  act(() => {
    notPrevented = fireEvent.keyDown(editor, { key, ...init });
  });
  return { prevented: !notPrevented };
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Tab in a shape label editor', () => {
  it('commits the label and adds the next step', () => {
    const { add, grow, onCommit, editor } = editing(true);
    expect(press(editor, 'Tab').prevented).toBe(true);
    expect(onCommit).toHaveBeenCalled();
    expect(add).toHaveBeenCalledWith('step');
    expect(grow).not.toHaveBeenCalled();
  });

  it('leaves Shift+Tab, and a shape that takes none, alone', () => {
    const first = editing(true);
    press(first.editor, 'Tab', { shiftKey: true });
    expect(first.add).not.toHaveBeenCalled();
    cleanup();
    const other = editing(false);
    press(other.editor, 'Tab');
    expect(other.add).not.toHaveBeenCalled();
  });
});
