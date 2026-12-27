import {
  contrastRatio,
  isBoxed,
  labelDrawnPx,
  labelIsBold,
  THEMES,
  type Element,
} from '@livedocuments/document';
import { describe, expect, it } from 'vitest';
import { buildTemplateTab } from './template-tab';
import { TEMPLATES } from './templates';

// Every template, landed in every theme (docs/specs/011-theme/multicolour-themes.md "Where it applies"): the words it
// sets on a fill of its own read there, whatever ink the theme paints the rest with.
type Inked = { fillColor?: string; textColor?: string; themeLockFill?: boolean };
const HEX = /^#[0-9a-f]{6}$/i;

/** The locked fill `el`'s words sit on: its own, else the topmost filled box under its middle; null for any other. */
function lockedGround(els: Element[], i: number): string | null {
  const el = els[i]!;
  if (!isBoxed(el)) return null;
  const own = el as Inked;
  if (el.type !== 'text') return own.themeLockFill ? (own.fillColor ?? null) : null;
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  for (let j = i - 1; j >= 0; j -= 1) {
    const under = els[j]!;
    const { fillColor, themeLockFill } = under as Inked;
    // A wash (a floor plan's room tint) shows what is under it.
    if (((under as { opacity?: number }).opacity ?? 1) < 1) continue;
    if (!isBoxed(under) || !fillColor || !HEX.test(fillColor)) continue;
    if (cx < under.x || cx > under.x + under.width) continue;
    if (cy < under.y || cy > under.y + under.height) continue;
    return themeLockFill ? fillColor : null;
  }
  return null;
}

describe('a template in every theme', () => {
  it('keeps its words above the contrast floor on the fills it brings', () => {
    const low: string[] = [];
    let checked = 0;
    for (const { kind } of TEMPLATES) {
      for (const theme of THEMES) {
        const els = buildTemplateTab('t', 'Tab', kind, theme.id).elements;
        els.forEach((el, i) => {
          // A step's look draws its own disc and number (docs/specs/009-elements/step-number.md).
          if (el.type === 'shape' && el.shape === 'step') return;
          const { label } = el as { label?: string };
          const ink = (el as Inked).textColor;
          const ground = label?.trim() && ink ? lockedGround(els, i) : null;
          if (!ground || !HEX.test(ground)) return;
          checked += 1;
          const px = labelDrawnPx(el as never);
          const large = px >= 24 || (px >= 18.66 && labelIsBold(el as never));
          const ratio = contrastRatio(ink!, ground);
          if (ratio < (large ? 3 : 4.5))
            low.push(`${kind} ${theme.id} "${label}" ${ratio.toFixed(2)}`);
        });
      }
    }
    expect(low).toEqual([]);
    expect(checked).toBeGreaterThan(1000);
  });
});
