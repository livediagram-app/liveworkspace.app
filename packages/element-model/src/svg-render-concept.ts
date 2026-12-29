// A concept graphic in the headless render (docs/specs/009-elements/concept-graphics.md): its rows in the accent ramp,
// placed from the same layouts the canvas face uses. The rest frame: every row shown, no animation.

import {
  arrowheadPoints,
  chevronLayout,
  conceptDrawsNotes,
  conceptFitPx,
  cycleLayout,
  hubDrawsSpokes,
  hubLayout,
  layerStackLayout,
  onionLayout,
  pyramidLayout,
  pyramidVariantOf,
} from './concept';
import { conceptDiscInk, conceptRamp } from './concept-ramp';
import type { BoxedElement } from './element';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { r2, xmlEscape } from './svg-render-primitives';
import { line as webLine, label as webLabel, lineChars } from './svg-render-web';
import { svgTimeline } from './svg-render-timeline';

type Shape = BoxedElement & { type: 'shape' };

const NOTE_LEADING = 1.25;
/** The smallest a stage's note is drawn: below it, its second line is cut with an ellipsis instead. */
const NOTE_MIN_PX = 10;

/** Words broken at spaces into lines of at most `max` characters (a longer word is cut there). */
function wrapWords(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const w = word.length > max ? cutText(word, max) : word;
    if (!line) line = w;
    else if (line.length + 1 + w.length <= max) line += ` ${w}`;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** A chevron stage's note in its slot (concept-graphics.md "Chevrons"): on one line at its size if it fits, else over
 *  two (where the slot is tall enough), shrinking toward the smallest size only once two lines at the size cannot
 *  hold it, and only then with its second line cut by an ellipsis. */
export function noteLines(
  text: string,
  width: number,
  height: number,
  px: number,
): { lines: string[]; px: number } {
  const most = (at: number) => (height >= at * NOTE_LEADING * 2 ? 2 : 1);
  for (let at = px; at >= NOTE_MIN_PX; at -= 1) {
    const lines = wrapWords(text, lineChars(width, at));
    if (lines.length <= most(at)) return { lines, px: at };
  }
  const at = Math.min(px, NOTE_MIN_PX);
  const max = lineChars(width, at);
  const count = most(at);
  const lines = wrapWords(text, max);
  const kept = lines.slice(0, count);
  const rest = lines.slice(count - 1).join(' ');
  kept[count - 1] = `${cutText(rest, Math.max(1, max - 1)).trimEnd()}…`;
  return { lines: kept, px: at };
}

export function svgConcept(
  el: Shape,
  o: { stroke: string; fill: string; labelColor: string; label: string; fontFamily?: string },
): string {
  const rows = el.conceptRows ?? [];
  const n = rows.length;
  if (n === 0 && el.shape !== 'cycle' && el.shape !== 'hub') return '';
  const ramp = conceptRamp(n, o.stroke, o.fill);
  // A cycle's later stages and a hub's satellites sit on discs in the fill, not on the canvas.
  const discInk = conceptDiscInk(o.labelColor, o.fill);
  const fontFamily = o.fontFamily;
  if (el.shape === 'layer-stack') {
    const l = layerStackLayout(
      el.width,
      el.height,
      n,
      rows.some((r) => !!r.note),
    );
    return rows
      .map((row, i) => {
        const b = l.bands[i]!;
        const labelRect = {
          x: b.x + 14,
          y: b.y,
          width: Math.max(0, b.width - 28),
          height: b.height,
        };
        let out =
          `<rect x="${r2(el.x + b.x)}" y="${r2(el.y + b.y)}" width="${r2(b.width)}" height="${r2(b.height)}" rx="8"` +
          ` fill="${xmlEscape(ramp[i]!.fill)}"/>` +
          webLine(
            el,
            row.label,
            labelRect,
            conceptFitPx(row.label, labelRect.width, l.labelPx),
            ramp[i]!.text,
            {
              align: 'start',
              bold: true,
              fontFamily,
            },
          );
        const note = l.notes[i];
        const rule = l.rules[i];
        if (note && rule && row.note) {
          out +=
            `<line x1="${r2(el.x + rule.x1)}" y1="${r2(el.y + rule.y)}" x2="${r2(el.x + rule.x2)}" y2="${r2(el.y + rule.y)}"` +
            ` stroke="${xmlEscape(o.labelColor)}" stroke-opacity="0.35" stroke-width="1"/>` +
            webLine(
              el,
              row.note,
              note,
              conceptFitPx(row.note, note.width, l.notePx),
              o.labelColor,
              {
                align: 'start',
                opacity: 0.7,
                fontFamily,
              },
            );
        }
        return out;
      })
      .join('');
  }
  if (el.shape === 'pyramid') {
    const variant = pyramidVariantOf(el);
    const l = pyramidLayout(el.width, el.height, n, variant);
    const notes = conceptDrawsNotes(el);
    return rows
      .map((row, i) => {
        const t = l.tiers[i]!;
        const points = t.points.map((p) => `${r2(el.x + p.x)},${r2(el.y + p.y)}`).join(' ');
        // A funnel tier with a value splits its width with it, as the canvas face lays it out: the label centred in
        // the left half, the value (muted) in the right. One without takes the whole tier.
        const valued = notes && !!row.note;
        const half = valued ? { ...t.label, width: t.label.width / 2 } : t.label;
        const ink = ramp[i]!.text;
        const value = valued
          ? webLine(
              el,
              row.note!,
              { ...half, x: t.label.x + half.width },
              conceptFitPx(row.note!, half.width, l.labelPx),
              ink,
              { bold: true, opacity: 0.7, fontFamily },
            )
          : '';
        return (
          `<polygon points="${points}" fill="${xmlEscape(ramp[i]!.fill)}" stroke-linejoin="round"/>` +
          webLine(el, row.label, half, conceptFitPx(row.label, half.width, l.labelPx), ink, {
            bold: true,
            fontFamily,
          }) +
          value
        );
      })
      .join('');
  }
  if (el.shape === 'hub') {
    // Spokes under the discs, the hub solid in the accent, the satellites the fill ringed in the accent.
    const l = hubLayout(el.width, el.height, n);
    const spokes = hubDrawsSpokes(el)
      ? l.spokes
          // One spoke per satellite drawn: the layout keeps one even for a hub with no rows, which the canvas draws bare.
          .slice(0, rows.length)
          .map(
            (sp) =>
              `<line x1="${r2(el.x + sp.x1)}" y1="${r2(el.y + sp.y1)}" x2="${r2(el.x + sp.x2)}" y2="${r2(el.y + sp.y2)}"` +
              ` stroke="${xmlEscape(o.stroke)}" stroke-opacity="0.5" stroke-width="2"/>`,
          )
          .join('')
      : '';
    const hub =
      `<circle cx="${r2(el.x + l.centre.x)}" cy="${r2(el.y + l.centre.y)}" r="${r2(l.hubR)}" fill="${xmlEscape(o.stroke)}"/>` +
      webLabel(el, o.label, l.hubLabel, ramp[0]?.text ?? o.labelColor, fontFamily);
    const sats = rows
      .map((row, i) => {
        const d = l.satellites[i]!;
        const rect = {
          x: d.x - l.satR + 2,
          y: d.y - l.satR,
          width: Math.max(0, l.satR * 2 - 4),
          height: l.satR * 2,
        };
        return (
          `<circle cx="${r2(el.x + d.x)}" cy="${r2(el.y + d.y)}" r="${r2(l.satR)}" fill="${xmlEscape(o.fill)}"` +
          ` stroke="${xmlEscape(o.stroke)}" stroke-width="2"/>` +
          webLine(el, row.label, rect, conceptFitPx(row.label, rect.width, l.labelPx), discInk, {
            bold: true,
            fontFamily,
          })
        );
      })
      .join('');
    return spokes + hub + sats;
  }
  if (el.shape === 'onion') {
    // Outermost ring first, so each smaller one sits on top; the core is the accent, the rings step down the ramp.
    const l = onionLayout(el.width, el.height, n);
    const discs = l.radii
      .map((R, k) => ({ R, k }))
      .reverse()
      .map(
        ({ R, k }) =>
          `<circle cx="${r2(el.x + l.centre.x)}" cy="${r2(el.y + l.centre.y)}" r="${r2(R)}" fill="${xmlEscape(ramp[k]!.fill)}"/>`,
      )
      .join('');
    const labels = rows
      .map((row, k) => {
        const rect = l.labels[k]!;
        return webLine(
          el,
          row.label,
          rect,
          conceptFitPx(row.label, rect.width, l.labelPx),
          ramp[k]!.text,
          {
            bold: true,
            fontFamily,
          },
        );
      })
      .join('');
    return discs + labels;
  }
  if (el.shape === 'timeline-rail') return svgTimeline(el, rows, { ...o, fontFamily });
  if (el.shape === 'chevrons') {
    const notes = rows.some((r) => !!r.note);
    const l = chevronLayout(el.width, el.height, n, notes);
    return rows
      .map((row, i) => {
        const st = l.stages[i]!;
        const points = st.points.map((pt) => `${r2(el.x + pt.x)},${r2(el.y + pt.y)}`).join(' ');
        let out =
          `<polygon points="${points}" fill="${xmlEscape(ramp[i]!.fill)}" stroke-linejoin="round"/>` +
          webLine(
            el,
            row.label,
            st.label,
            conceptFitPx(row.label, st.label.width, l.labelPx),
            ramp[i]!.text,
            {
              bold: true,
              fontFamily,
            },
          );
        if (st.note && row.note) {
          const fit = noteLines(row.note, st.note.width, st.note.height, l.notePx);
          const lh = fit.px * NOTE_LEADING;
          const top = st.note.y + (st.note.height - lh * fit.lines.length) / 2;
          out += fit.lines
            .map((text, k) =>
              webLine(
                el,
                text,
                { ...st.note!, y: top + k * lh, height: lh },
                fit.px,
                o.labelColor,
                { opacity: 0.7, fontFamily },
              ),
            )
            .join('');
        }
        return out;
      })
      .join('');
  }
  // Cycle: arcs under the discs, the first disc solid in the accent, the rest the fill ringed in the accent.
  const l = cycleLayout(el.width, el.height, n);
  const head = Math.min(10, Math.max(6, l.discR * 0.14));
  const arcs = l.arcs
    .map(
      (a) =>
        `<path d="${a.d}" transform="translate(${r2(el.x)} ${r2(el.y)})" fill="none" stroke="${xmlEscape(o.stroke)}" stroke-width="2" stroke-linecap="round"/>` +
        `<polygon points="${arrowheadPoints({ x: el.x + a.end.x, y: el.y + a.end.y }, a.angle, head)}" fill="${xmlEscape(o.stroke)}"/>`,
    )
    .join('');
  const discs = rows
    .map((row, i) => {
      const d = l.discs[i]!;
      const first = i === 0;
      const rect = {
        x: d.x - l.discR + 4,
        y: d.y - l.discR,
        width: Math.max(0, l.discR * 2 - 8),
        height: l.discR * 2,
      };
      return (
        `<circle cx="${r2(el.x + d.x)}" cy="${r2(el.y + d.y)}" r="${r2(l.discR)}" fill="${xmlEscape(first ? o.stroke : o.fill)}"` +
        (first ? '' : ` stroke="${xmlEscape(o.stroke)}" stroke-width="2"`) +
        '/>' +
        webLine(
          el,
          row.label,
          rect,
          conceptFitPx(row.label, rect.width, l.labelPx),
          first ? ramp[0]!.text : discInk,
          {
            bold: true,
            fontFamily,
          },
        )
      );
    })
    .join('');
  return arcs + discs + webLabel(el, o.label, l.centreLabel, o.labelColor, fontFamily);
}
