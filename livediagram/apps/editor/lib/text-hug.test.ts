import { describeTextHug } from '@liveworkspace/editor-suites/text-hug-suite';
import { describe, expect, it } from 'vitest';
import {
  createText,
  TEXT_SCALE_MAX,
  TEXT_SCALE_MIN,
  type TextElement,
} from '@livediagram/document';
import {
  hugCommittedText,
  hugResizedText,
  hugsText,
  hugTextSize,
  placedTextBox,
  TEXT_HUG_MAX_WIDTH,
  textHugPadding,
  textHugPaddingCss,
} from './text-hug';

describeTextHug({
  createText,
  TEXT_SCALE_MAX,
  TEXT_SCALE_MIN,
  hugCommittedText,
  hugResizedText,
  hugsText,
  hugTextSize,
  TEXT_HUG_MAX_WIDTH,
  textHugPadding,
  textHugPaddingCss,
});

function text(patch: Partial<TextElement> = {}): TextElement {
  return { ...createText(0, 0), label: 'Hello', ...patch };
}

describe('placedTextBox', () => {
  const drag = { x: 10, y: 20, width: 200, height: 90 };

  it('puts a click-placed box empty, fitting its words, with the caret at the click', () => {
    const box = placedTextBox(text({ textSize: 'sm' }), true, { x: 100, y: 50 }, drag);
    expect(box).toEqual({ label: '', sizing: 'fit', x: 96, y: 39, width: 8, height: 22 });
  });

  it('takes the dragged width, wrapping, and one line of height from a drag', () => {
    const box = placedTextBox(text({ textSize: 'sm' }), false, { x: 10, y: 20 }, drag);
    expect(box).toEqual({ label: '', sizing: 'wrap', x: 10, y: 20, width: 200, height: 22 });
  });
});
