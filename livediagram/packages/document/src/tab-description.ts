// A tab's description, its alt text (docs/specs/008-canvas/diagram-check.md "Alt text"): one cleaning rule shared with
// an image's alt text, so a tab and a picture store the same clean line.

import { cleanImageAlt, IMAGE_ALT_MAX } from '@liveworkspace/element-model/image-alt';
import type { Tab } from './tab-type';

/** The most characters a tab's description keeps: an image's alt text's bound (one or two sentences). */
export const TAB_DESCRIPTION_MAX = IMAGE_ALT_MAX;

/** The description as it is stored: one line, trimmed, at most TAB_DESCRIPTION_MAX characters. `''` means none. */
export const cleanTabDescription = (value: string): string => cleanImageAlt(value);

/** The tab with its description set (cleaned), or removed when the words clean to nothing. The same tab when unchanged. */
export function withTabDescription<T extends Pick<Tab, 'id' | 'description'>>(
  tab: T,
  value: string,
): T {
  const clean = cleanTabDescription(value);
  if ((tab.description ?? '') === clean) return tab;
  if (clean) return { ...tab, description: clean };
  const { description: _drop, ...rest } = tab;
  void _drop;
  return rest as T;
}
