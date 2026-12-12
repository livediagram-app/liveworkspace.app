import { describe, expect, it } from 'vitest';
import { THEMES, type Element } from '@livedocuments/document';
import { applyQuickBackdrop, quickStyleView } from './quick-style';

// docs/specs/008-canvas/quick-style-panel.md "Sections", docs/specs/011-theme/page-designs.md "Backdrop per text box".
const theme = THEMES[0]!;
const text = (id: string, extra: Record<string, unknown> = {}) =>
  ({
    id,
    type: 'text',
    x: 0,
    y: 0,
    width: 200,
    height: 40,
    label: 'Hi',
    ...extra,
  }) as unknown as Element;
const square = {
  id: 's',
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 50,
  height: 50,
} as Element;

describe('the Backdrop section', () => {
  it('is offered on texts alone, Auto when nothing is stored', () => {
    expect(quickStyleView([text('a')], theme)!.sections.backdrop).toEqual({
      value: 'auto',
      ids: ['a'],
    });
    expect(quickStyleView([square], theme)!.sections.backdrop).toBeUndefined();
    // A locked text is left alone.
    expect(quickStyleView([text('a', { locked: true })], theme)).toBeNull();
  });

  it('shows the shared choice, none when the texts differ, and sets only the texts', () => {
    const on = [text('a', { backdrop: 'on' }), text('b', { backdrop: 'on' }), square];
    expect(quickStyleView(on, theme)!.sections.backdrop).toEqual({ value: 'on', ids: ['a', 'b'] });
    const mixed = [text('a', { backdrop: 'off' }), text('b')];
    expect(quickStyleView(mixed, theme)!.sections.backdrop!.value).toBeNull();
  });

  it('pins On or Off, frees with Auto, and never touches another kind or a locked text', () => {
    expect(applyQuickBackdrop(text('a'), 'off')).toMatchObject({ backdrop: 'off' });
    const freed = applyQuickBackdrop(text('a', { backdrop: 'on' }), 'auto');
    expect('backdrop' in freed).toBe(false);
    expect(applyQuickBackdrop(square, 'on')).toBe(square);
    const locked = text('a', { locked: true });
    expect(applyQuickBackdrop(locked, 'on')).toBe(locked);
  });
});
