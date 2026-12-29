// The contrast guard (docs/specs/011-theme/page-designs.md "Readability"): for each text on a page, an estimate of the
// design under it; where the text would not read, a scrim (a soft plate in the page's tone) or, with the guard set to
// warn, a warning only. A text's Backdrop ("Backdrop per text box") overrules it: pinned On it always has its plate,
// pinned Off never, and neither is counted as hard to read. Pure; read once per settled change, never on a drag
// frame.
import { colourIsOpaque, contrastRatio } from '@liveworkspace/element-model/colour-math';
import {
  isLargeText,
  labelDrawnPx,
  labelIsBold,
  LARGE_TEXT_CONTRAST,
  TEXT_CONTRAST,
} from '@liveworkspace/element-model/text-contrast';
import { mixHex } from '@liveworkspace/model-core/color-wash';
import type { Element } from '../index';
import type { PageRect } from '../page';
import { PAGE_DESIGN_BY_ID } from '@liveworkspace/page-designs/catalogue';
import { backdropOf } from '../text-backdrop';
import { plateUnder, textOnPage } from './backdrop';
import type { DesignScrim, PaintedDesign } from '@liveworkspace/page-designs/render';
import { calmStops } from '@liveworkspace/page-designs/render';

export { SCRIM_OPACITY, SCRIM_PAD } from './backdrop';

export type DesignGuardResult = {
  scrims: DesignScrim[];
  // The ids of the texts following the guard that do not read on the design (with a scrim, before it).
  failing: string[];
  // The ids of the texts with a plate under them: the guard's scrims and the texts pinned On.
  plated: string[];
  // The ids of the texts pinned Off that the guard would flag: left bare, and not counted as failing.
  waived: string[];
};

/** The calm's share of the design at a point of the page (fractions), as the mask draws it. */
export function calmShareAt(calm: number, fx: number, fy: number): number {
  const d = Math.min(1, Math.hypot((fx - 0.5) * 2, (fy - 0.5) * 2));
  const stops = calmStops(calm);
  for (let i = 1; i < stops.length; i += 1) {
    const [o1, a1] = stops[i]!;
    const [o0, a0] = stops[i - 1]!;
    if (d <= o1) return a0 + ((a1 - a0) * (d - o0)) / Math.max(1e-6, o1 - o0);
  }
  return 1;
}

type TextLike = {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  textColor?: string;
  fillColor?: string;
};

/** Which texts on the page fail on its design, and their scrims (page px). */
export function designGuard(
  d: Pick<PaintedDesign, 'id' | 'palette' | 'intensity' | 'calm' | 'tuning'> &
    Partial<Pick<PaintedDesign, 'layers'>>,
  rect: PageRect,
  elements: readonly Element[],
): DesignGuardResult {
  const busy = PAGE_DESIGN_BY_ID[d.id].busy;
  const p = d.palette;
  const plates = d.layers?.flatMap((l) => l.plates ?? []) ?? [];
  const out: DesignGuardResult = { scrims: [], failing: [], plated: [], waived: [] };
  for (const el of elements) {
    if (el.type !== 'text') continue;
    const t = el as unknown as TextLike;
    if (!textOnPage(t, rect)) continue;
    const pin = backdropOf(el);
    // Pinned On: the person's plate, whatever the design or the guard's setting.
    if (pin === 'on') {
      out.scrims.push(plateUnder(t, rect, p.base));
      out.plated.push(t.id);
      continue;
    }
    if (t.fillColor && colourIsOpaque(t.fillColor)) continue;
    const cx = t.x + t.width / 2 - rect.x;
    const cy = t.y + t.height / 2 - rect.y;
    const share = busy * d.intensity * calmShareAt(d.calm, cx / rect.width, cy / rect.height);
    const ink = t.textColor && /^#[0-9a-f]{6}$/i.test(t.textColor) ? t.textColor : p.ink;
    const under = [p.a, p.b, p.c, p.ink].map((c) => mixHex(c, p.base, share));
    // A solid part under any of the text's box shows at its own strength there, not the design's average.
    const tx = t.x - rect.x;
    const ty = t.y - rect.y;
    for (const pl of plates) {
      const x0 = Math.max(tx, pl.x);
      const y0 = Math.max(ty, pl.y);
      const x1 = Math.min(tx + t.width, pl.x + pl.w);
      const y1 = Math.min(ty + t.height, pl.y + pl.h);
      if (x1 <= x0 || y1 <= y0) continue;
      const at =
        pl.opacity *
        d.intensity *
        calmShareAt(d.calm, (x0 + x1) / 2 / rect.width, (y0 + y1) / 2 / rect.height);
      for (const c of pl.colours) under.push(mixHex(c, p.base, at));
    }
    const worst = Math.min(...under.map((c) => contrastRatio(ink, c)));
    const need = isLargeText(labelDrawnPx(el), labelIsBold(el))
      ? LARGE_TEXT_CONTRAST
      : TEXT_CONTRAST;
    if (worst >= need) continue;
    // Pinned Off: left bare by choice, so not a warning the person must fix.
    if (pin === 'off') {
      out.waived.push(t.id);
      continue;
    }
    out.failing.push(t.id);
    if (d.tuning.guard === 'warn') continue;
    out.scrims.push(plateUnder(t, rect, p.base));
    out.plated.push(t.id);
  }
  return out;
}
