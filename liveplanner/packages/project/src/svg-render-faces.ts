// Behaviour faces in the headless render (docs/specs/012-collaboration/session-button.md to /137): the
// session buttons, the picker, the comment and action panels, drawn with svg-render-face-kit.ts.
//
// These kinds all once exported as the SAME thing: a rounded box with the
// kind's name centred in it. What they draw here is each face's structure and
// marks in its real colours and at its real scale; what they leave out is
// motion and the pressed / live states of controls, which cannot be pressed
// in a still image (docs/specs/020-import-export/export-fidelity.md).
//
// Layout is in DESIGN units and then scaled, exactly as CollabScale does on
// the canvas: a card is composed at its kind's default size and scaled to the
// box, so a big one has bigger type rather than more padding.

import { r2, xmlEscape } from '@liveworkspace/element-model/svg-render-primitives';
import { formatTimerClock } from './session';
import { sessionButtonPlan, type SessionButtonConfig } from './behaviour-config';
import { sessionButtonText } from './session-button-text';
import { borderOf } from '@liveworkspace/element-model/svg-render-border';
import { svgPicker } from '@liveworkspace/element-model/svg-render-picker';
import { pickerAccent } from '@liveworkspace/element-model/picker-layout';
import { ownColours } from './behaviour-skin';
import type { CanvasSurface } from './colors';
import { collabAccent, fitLine, text, wrapLines, type Face } from './svg-render-face-kit';
import { svgActionPanel, svgCommentPanel } from './svg-render-panel-faces';

/** The Behaviour kinds this module draws a face for, so the caller knows not
 *  to print the generic centred label over the top of one. */
export const BEHAVIOUR_FACE_SHAPES = new Set<string>([
  'session-button',
  'picker',
  'comment-pin',
  'action-card',
]);

// ── Behaviour elements (docs/specs/012-collaboration/session-button.md, picker.md, /135, /136) ──────────

export function svgBehaviourFace(
  el: Face,
  label: string,
  color: string,
  stroke: string,
  // The paper under the element, for the faces whose look follows it (the
  // Picker's button), exactly as the canvas face reads it.
  surface: CanvasSurface = 'light',
  // The card's resolved fill, for the Comment and Action panels' accent ink.
  fill?: string,
): string | null {
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  const title = label.trim();
  switch (el.shape) {
    case 'session-button': {
      // The tool as the canvas reads it, through its plan: a missing or unknown tool is the timer.
      const tool = sessionButtonPlan(el.session).tool;
      // A timer reads as the canvas's idle dial (SessionTimerFace): ticks
      // along the top edge, the kicker and the configured length. The Start
      // control is editor chrome and stays out of the image.
      if (tool === 'timer') return timerFace(el, cx, cy, color);
      // The other tools: the tool's glyph (SessionButtonFace's), over its label or, with none, what pressing it does
      // ("Start vote" over "3 dots each").
      return sessionToolGlyph(tool, cx, cy - 12, color) + sessionWords(el, title, cx, cy, color);
    }
    case 'picker':
      return picker(el, title, color, surface);
    case 'comment-pin':
      // docs/specs/012-collaboration/comment-pin.md "The look": the thread as bubbles, read only.
      return svgCommentPanel(el, title, color, collabAccent(stroke, fill ?? '#ffffff', color));
    case 'action-card':
      // docs/specs/012-collaboration/action-panel.md "The card": a row per action, the Add Action bar.
      return svgActionPanel(el, title, color, collabAccent(stroke, fill ?? '#ffffff', color));
    default:
      return null;
  }
}

/**
 * A face wrapped in the element's typeface (docs/specs/004-interface-design/fonts.md).
 *
 * One group rather than an attribute on each of the twenty-odd text marks
 * inside: SVG text inherits `font-family`, so the wrapper is both shorter and
 * impossible to forget on a new mark.
 */
export function svgFace(body: string, fontFamily?: string): string {
  if (!body) return '';
  return `<g font-family="${xmlEscape(fontFamily ?? 'system-ui, sans-serif')}">${body}</g>`;
}

// SessionTimerFace idle: DialTicks (24 ticks, every sixth a taller quarter
// mark) along the top edge, then "TIMER" and the clock side by side.
const DIAL_TICKS = 24;
function timerFace(el: Face, cx: number, cy: number, color: string): string {
  const ticks = Array.from({ length: DIAL_TICKS }, (_, i) => {
    const quarter = i % 6 === 0;
    const x = el.x + 0.5 + (i / (DIAL_TICKS - 1)) * (el.width - 1);
    return `<rect x="${r2(x - 0.5)}" y="${r2(el.y)}" width="1" height="${quarter ? 7 : 4}" fill="${xmlEscape(color)}" fill-opacity="${quarter ? 0.3 : 0.16}"/>`;
  }).join('');
  const clock = formatTimerClock((el.session?.minutes ?? 5) * 60_000);
  // Kicker ~33px wide, 8px gap, clock at ~8px a digit: the pair centred.
  const kickerW = 33;
  const clockW = clock.length * 8;
  const x0 = cx - (kickerW + 8 + clockW) / 2;
  return (
    // Clipped to the rounded box, as the face's overflow-hidden clips them.
    `<clipPath id="dial-${xmlEscape(el.id)}"><rect x="${r2(el.x)}" y="${r2(el.y)}" width="${r2(el.width)}" height="${r2(el.height)}" rx="${r2(borderOf(el).radius)}"/></clipPath>` +
    `<g clip-path="url(#dial-${xmlEscape(el.id)})">${ticks}</g>` +
    text(x0, cy + 3.5, 'Timer', { size: 10, weight: 500, color, opacity: 0.7, uppercase: true }) +
    text(x0 + kickerW + 8, cy + 5, clock, { size: 14, weight: 600, color })
  );
}

// PickerFace at rest (docs/specs/012-collaboration/picker.md "The look"): the shared render, with the accent
// the canvas takes (the element's own stroke, or the brand sky for the paper).
function picker(el: Face, title: string, color: string, surface: CanvasSurface): string {
  return svgPicker(el, title, color, pickerAccent(ownColours(el).stroke, surface));
}

// A Session tool's glyph, 20 px, centred at (x, y): a stopwatch or three vote dots.
function sessionToolGlyph(tool: string | undefined, x: number, y: number, color: string): string {
  const ink = xmlEscape(color);
  if (tool === 'vote')
    return [-7, 0, 7]
      .map((dx) => `<circle cx="${r2(x + dx)}" cy="${r2(y)}" r="3" fill="${ink}"/>`)
      .join('');
  return (
    `<circle cx="${r2(x)}" cy="${r2(y)}" r="10" fill="none" stroke="${ink}" stroke-width="1.5"/>` +
    `<path d="M ${r2(x)} ${r2(y - 6)} L ${r2(x)} ${r2(y)} L ${r2(x + 5)} ${r2(y + 3)}" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>`
  );
}

// A Session button's words: its own label, or what pressing it does, as the editor's face says it.
function sessionWords(
  el: { session?: SessionButtonConfig; width: number },
  title: string,
  cx: number,
  cy: number,
  color: string,
): string {
  // Within the button, as the canvas's face clamps them: the kicker on one line, the action on at most two.
  const room = Math.max(24, el.width - 16);
  if (title)
    return text(cx, cy + 16, fitLine(title, room, 12), {
      size: 12,
      weight: 600,
      color,
      anchor: 'middle',
    });
  const { kicker, action } = sessionButtonText(sessionButtonPlan(el.session));
  const lines = wrapLines(action, room, 12, 2);
  return (
    text(cx, cy + 12, fitLine(kicker, room, 9), {
      size: 9,
      weight: 500,
      color,
      anchor: 'middle',
      opacity: 0.7,
      uppercase: true,
    }) +
    lines
      .map((line, i) =>
        text(cx, cy + 27 + i * 14, line, { size: 12, weight: 600, color, anchor: 'middle' }),
      )
      .join('')
  );
}
