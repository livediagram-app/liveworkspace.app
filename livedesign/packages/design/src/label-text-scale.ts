// The shared label scale, and a picked size over it.
import type { Element, TextSize } from './index';

export * from '@liveworkspace/design-model/label-text-scale';

/**
 * The element with a picked text size (docs/specs/004-interface-design/fonts.md "Text size"): the
 * size is the size the words draw at, so any scale goes with it.
 */
export function withPickedTextSize<E extends Element>(el: E, size: TextSize): E {
  if (!('textScale' in el)) return { ...el, textSize: size };
  const { textScale: _scale, ...rest } = el as E & { textScale?: number };
  void _scale;
  return { ...rest, textSize: size } as E;
}
