// The lint's findings in people's words, for the editor's Diagram Check (docs/specs/008-canvas/diagram-check.md "What
// it shows", "Fixes"): one sentence a finding naming elements by their labels, never a code or a ref; the ids it is
// about, for selecting them; and the fix a person can run with one press, where the finding's own fix is mechanical.

import type { LintCode, LintFinding, LintSeverity } from '@livediagram/api-schema';
import { cutText, computeRefs, type Element, type Endpoint, type Tab } from '@livediagram/document';

/** What a Fix button does, for its label and its telemetry type. */
export type CheckFixAction =
  | 'Reroute'
  | 'Move'
  | 'MoveLabel'
  | 'MoveName'
  | 'Widen'
  | 'MakeTaller'
  | 'SmallerText'
  | 'MoveApart'
  | 'MoveInside'
  | 'Delete'
  | 'UseTheme';

/** The button's words for each action. */
export const CHECK_FIX_LABELS: Readonly<Record<CheckFixAction, string>> = {
  Reroute: 'Reroute',
  Move: 'Move',
  MoveLabel: 'Move Label',
  MoveName: 'Move Name',
  Widen: 'Widen',
  MakeTaller: 'Make Taller',
  SmallerText: 'Smaller Text',
  MoveApart: 'Move Apart',
  MoveInside: 'Move Inside',
  Delete: 'Delete',
  UseTheme: 'Use Theme',
};

/** A finding's one-press fix: an edit operation line run on the tab, or Tidy Up for a tangle. `elementId` is the
 *  element the line changes, so the view can hold the fix while that element is locked. */
export type CheckFix =
  | { kind: 'edit'; action: CheckFixAction; line: string; subject: string; elementId: string }
  | { kind: 'tidy' };

/** What kind of finding it is: the lint's code, or one of the alt-text checks. Findings of one kind make one group in
 *  the view (docs/specs/008-canvas/diagram-check.md "What it shows"). */
export type CheckKind = LintCode | 'image-alt' | 'tab-description';

export type CheckFinding = {
  /** Stable for the same finding across checks of the same tab: its code and the elements it names. */
  key: string;
  kind: CheckKind;
  severity: LintSeverity;
  /** One sentence, in people's words. */
  text: string;
  /** The element it is about, as a group's row names it: "An unnamed square", "The arrow from "A" to "B"". */
  subject: string;
  /** What to do by hand, where no button does it ("Shorten its label to 12 characters or fewer."). */
  advice?: string;
  /** The elements it is about, for selecting them and bringing them into view. */
  elementIds: string[];
  fix: CheckFix | null;
  /** A missing description: a picture's or the tab's, opened in place to a field (alt-text.ts). */
  alt?: { target: 'image'; elementId: string; current: string } | { target: 'tab' };
};

/** The longest label a sentence quotes before it is cut with an ellipsis. */
export const CHECK_NAME_MAX = 32;

const WHITE_SPACE = /\s+/g;

/** An element's label on one line, cut at CHECK_NAME_MAX; '' when it has none. */
export function labelOf(el: Element): string {
  const raw =
    el.type === 'image'
      ? ''
      : typeof (el as { label?: unknown }).label === 'string'
        ? (el as { label: string }).label
        : '';
  const line = raw.replace(WHITE_SPACE, ' ').trim();
  return line.length > CHECK_NAME_MAX ? `${cutText(line, CHECK_NAME_MAX - 1).trimEnd()}…` : line;
}

// What an element with no label is, in words.
function kindWords(el: Element): string {
  switch (el.type) {
    case 'image':
      return 'picture';
    case 'text':
      return 'text box';
    case 'sticky':
      return 'sticky note';
    case 'table':
      return 'table';
    case 'shape':
      return el.shape.replace(/-/g, ' ');
    default:
      return 'element';
  }
}

/** A label as a sentence names it: in quotes, so it reads as a name ("Bus passes"), not as words of the sentence. */
const quoted = (label: string) => `"${label}"`;

/** How a sentence names an element: its label in quotes, else "an unnamed square"; an arrow by what it joins. */
export function nameOf(
  el: Element | undefined,
  byId: ReadonlyMap<string | undefined, Element>,
): string {
  if (!el) return 'something no longer there';
  if (el.type === 'arrow') {
    const end = (e: Endpoint) => (e.kind === 'pinned' ? byId.get(e.elementId) : undefined);
    const from = end(el.from);
    const to = end(el.to);
    const label = labelOf(el);
    if (from && to && from.type !== 'arrow' && to.type !== 'arrow')
      return `the arrow from ${nameOf(from, byId)} to ${nameOf(to, byId)}`;
    if (label) return `the arrow labelled ${quoted(label)}`;
    return 'an arrow';
  }
  const label = labelOf(el);
  if (label) return quoted(label);
  return `an unnamed ${kindWords(el)}`;
}

// "A, B and C".
function listOf(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Words with their first letter a capital: a name opening a row ("An unnamed square"). */
export const capitalised = (words: string) => `${words.charAt(0).toUpperCase()}${words.slice(1)}`;

const sentence = (words: string) => `${capitalised(words)}.`;

// Whole numbers in a message, in order (a short scan, no pattern that can backtrack).
function numbersIn(text: string): number[] {
  const out: number[] = [];
  let run = '';
  for (const ch of `${text} `) {
    if ((ch >= '0' && ch <= '9') || (ch === '.' && run !== '')) run += ch;
    else if (run) {
      // A sentence's full stop after a number is not part of it: parseFloat stops there.
      out.push(parseFloat(run));
      run = '';
    }
  }
  return out;
}

type Resolve = {
  idOf: (ref: string | undefined) => string | undefined;
  byId: ReadonlyMap<string | undefined, Element>;
  name: (ref: string | undefined) => string;
};

// The element a fix's selector names: a ref, or an arrow's `from->to`.
function selectorId(selector: string, r: Resolve): string | undefined {
  const at = selector.indexOf('->');
  if (at < 0) return r.idOf(selector);
  const from = r.idOf(selector.slice(0, at));
  const to = r.idOf(selector.slice(at + 2));
  for (const el of r.byId.values())
    if (
      el.type === 'arrow' &&
      el.from.kind === 'pinned' &&
      el.to.kind === 'pinned' &&
      el.from.elementId === from &&
      el.to.elementId === to
    )
      return el.id;
  return undefined;
}

const GAP = /^gap:\d+$/;

/** The one-press fix for a finding's fix line, or null where it needs a person's words or judgement. */
export function fixOf(finding: Pick<LintFinding, 'code' | 'fix'>, r: Resolve): CheckFix | null {
  const line = finding.fix.trim();
  if (line.startsWith('layout ')) return { kind: 'tidy' };
  if (line.includes('<') || line.includes(', or ') || line.includes('; ')) return null;
  const words = line.split(' ');
  const [verb, selector = '', ...rest] = words;
  const id = selectorId(selector, r);
  if (!id) return null;
  const subject = nameOf(r.byId.get(id), r.byId);
  const edit = (action: CheckFixAction): CheckFix => ({
    kind: 'edit',
    action,
    line,
    subject,
    elementId: id,
  });
  const field = rest[0] ?? '';
  if (verb === 'set') {
    if (rest.length === 1 && field.startsWith('line=')) return edit('Reroute');
    if (rest.length === 1 && field.startsWith('labelOffset=')) return edit('MoveLabel');
    if (rest.length === 1 && field === 'textAlignY=bottom') return edit('MoveName');
    if (rest.length === 1 && field.startsWith('width=')) return edit('Widen');
    if (rest.length === 1 && field.startsWith('height=')) return edit('MakeTaller');
    if (rest.length === 1 && field === 'text=sm') return edit('SmallerText');
    if (rest.length > 0 && rest.every((f) => f === 'fill=' || f === 'stroke='))
      return edit('UseTheme');
    return null;
  }
  // A move apart may carry the gap that clears the first one's lines (fixes.ts textOverlap).
  const apart = field.startsWith('right-of:') || field.startsWith('below:');
  if (verb === 'move' && apart && (rest.length === 1 || (rest.length === 2 && GAP.test(rest[1]!))))
    return edit('MoveApart');
  if (verb === 'move' && rest.length === 1) {
    if (field.startsWith('by=')) return edit('Move');
    if (field.startsWith('inside:')) return edit('MoveInside');
    return null;
  }
  if (verb === 'rm' && rest.length === 0 && finding.code === 'arrow-dangling')
    return edit('Delete');
  return null;
}

// The words between `start` and `end` in a message, or ''.
function between(text: string, start: string, end: string): string {
  const a = text.indexOf(start);
  if (a < 0) return '';
  const from = a + start.length;
  const b = text.indexOf(end, from);
  return b < 0 ? '' : text.slice(from, b);
}

// The sentence and any advice for one finding.
function wordsFor(f: LintFinding, r: Resolve): { text: string; advice?: string } {
  const [first, ...others] = f.refs;
  const A = r.name(first);
  const B = r.name(others[0]);
  const names = (refs: readonly string[]) => listOf(refs.map((ref) => r.name(ref)));
  switch (f.code) {
    case 'box-overlap':
      return { text: sentence(`${A} overlaps ${B}`) };
    case 'arrow-dangling':
      return { text: sentence(`${A} points at something that is no longer there`) };
    case 'arrow-behind-box':
      return {
        text: sentence(`${A} passes behind ${names(others)}`),
        advice: 'Move a box out of its way, or give the arrow another line style.',
      };
    case 'edge-crossings': {
      const crossings = numbersIn(f.message.slice(f.message.indexOf(': ')))[0];
      return {
        text: sentence(
          `Arrows cross each other ${crossings} times, which makes this tab hard to follow`,
        ),
        advice: 'Tidy Up lays it out again with fewer crossings.',
      };
    }
    case 'edge-overlap':
      return {
        text: sentence(
          f.message.includes('side by side')
            ? `${A} and ${B} run side by side, too close to tell apart`
            : `${A} and ${B} run on top of each other`,
        ),
      };
    case 'label-collision':
      return labelCollisionWords(f, r);
    case 'label-overflow':
      return labelOverflowWords(f, String(first), A);
    case 'node-isolated':
      return {
        text: sentence(`${A} has no arrows to or from it`),
        advice: 'Connect it, or remove it if it is not part of the diagram.',
      };
    case 'group-escape':
      return { text: sentence(`${A} sticks out of ${B}`) };
    case 'group-split-edges': {
      const [crossing, total] = numbersIn(f.message.slice(f.message.indexOf(':')));
      return {
        text: sentence(`${crossing} of the ${total} arrows of ${A} cross its border`),
        advice: 'Group by what belongs together, or drop the group.',
      };
    }
    case 'duplicate-label':
      // The first box's name is the label they share.
      return {
        text: sentence(`${f.refs.length} boxes share the label ${A}`),
        advice: 'Rename one, or merge them.',
      };
    case 'flow-backwards':
      return {
        text: sentence(`${A} points against the flow of the diagram`),
        advice: 'Reverse it, unless it closes a loop.',
      };
    case 'aspect-extreme': {
      const ratio = numbersIn(between(f.message, ', ', ' times'))[0];
      const wide = f.message.includes('wider than tall');
      return {
        text: sentence(
          `The drawing is ${ratio} times ${wide ? 'wider than it is tall' : 'taller than it is wide'}`,
        ),
        advice: 'Tidy Up can lay it out in the other direction.',
      };
    }
    case 'colour-on-themed': {
      const fields = between(f.message, 'sets its ', ' on a themed tab').replace(
        'stroke',
        'border',
      );
      return {
        text: sentence(`${A} uses its own ${fields || 'colour'} rather than the theme's`),
      };
    }
    case 'text-overflow':
      return { text: sentence(`${A} is printed over ${B}`) };
  }
}

function labelCollisionWords(f: LintFinding, r: Resolve): { text: string; advice?: string } {
  const [first, ...others] = f.refs;
  const A = r.name(first);
  if (f.message.endsWith('is written over its figure'))
    return { text: sentence(`The name of ${A} is written over its figure`) };
  const fits = numbersIn(between(f.fix, 'at most ', ' characters'))[0];
  const advice =
    fits !== undefined ? `Shorten its label to ${fits} characters or fewer.` : undefined;
  const labels = f.message.split("'s label").length - 1;
  const struck = f.message.includes(' struck by ');
  // refs: the arrow, then the boxes its label hits, then the arrows whose labels it overlaps, then those striking it.
  const arrows = others.filter((ref) => r.byId.get(r.idOf(ref))?.type === 'arrow');
  const boxes = others.filter((ref) => !arrows.includes(ref));
  const parts: string[] = [];
  if (boxes.length) parts.push(`overlaps ${listOf(boxes.map((ref) => r.name(ref)))}`);
  const labelArrows = arrows.slice(0, labels);
  if (labelArrows.length)
    parts.push(`overlaps the label on ${listOf(labelArrows.map((ref) => r.name(ref)))}`);
  const strikers = struck ? arrows.slice(labels) : [];
  if (strikers.length) parts.push(`is crossed by ${listOf(strikers.map((ref) => r.name(ref)))}`);
  return {
    text: sentence(`The label on ${A} ${parts.length ? listOf(parts) : 'collides with something'}`),
    ...(advice ? { advice } : {}),
  };
}

function labelOverflowWords(
  f: LintFinding,
  ref: string,
  A: string,
): { text: string; advice?: string } {
  const m = f.message;
  if (m.includes(' needs ') && m.includes(' lines, holds ')) {
    const [lines, holds] = numbersIn(m.slice(m.indexOf(' needs ')));
    return {
      text: sentence(
        `The text in ${A} does not fit: it needs ${lines} lines and has room for ${holds}`,
      ),
      ...(f.fix.includes('<') ? { advice: 'Shorten its text; detail can go in a note.' } : {}),
    };
  }
  if (m.includes(' word "')) {
    const word = between(m, ' word "', '" breaks');
    return {
      text: sentence(`${A} is narrower than the word ${quoted(word)}, which breaks mid-word`),
    };
  }
  if (m.endsWith('heading is wider than its box'))
    return { text: sentence(`The heading of ${A} is wider than its box`) };
  if (m.endsWith('body cut short'))
    return { text: sentence(`The description on ${A} is cut off at its foot`) };
  // `<ref> title and subtitle cut short`: the words after the ref name what was cut.
  const what = m.slice(ref.length + 1, m.lastIndexOf(' cut short'));
  return { text: sentence(`The ${what} on ${A} is cut short`) };
}

const first = (f: LintFinding) => f.refs[0];

/** Each lint finding in people's words, in the lint's order. */
export function explainFindings(
  tab: Pick<Tab, 'elements'>,
  findings: readonly LintFinding[],
): CheckFinding[] {
  const refs = computeRefs(tab.elements.map((el) => el.id));
  const byRef = new Map<string | undefined, string>();
  for (const el of tab.elements) byRef.set(refs.refOf(el.id), el.id);
  const byId = new Map<string | undefined, Element>(tab.elements.map((el) => [el.id, el]));
  const idOf = (ref: string | undefined) => byRef.get(ref);
  const r: Resolve = { idOf, byId, name: (ref) => nameOf(byId.get(idOf(ref)), byId) };
  return findings.map((f) => {
    const elementIds = f.refs.map(idOf).filter((id): id is string => id !== undefined);
    const words = wordsFor(f, r);
    // A tangle with no mechanical fix of its own is Tidy Up's (its previews show what each layout would do).
    const fix = fixOf(f, r) ?? (f.code === 'edge-crossings' ? ({ kind: 'tidy' } as const) : null);
    return {
      key: `${f.code}:${f.refs.join(',')}`,
      kind: f.code,
      severity: f.severity,
      text: words.text,
      // The fix's own subject where it has one (the element it changes), else the first element named; a finding of
      // the whole drawing (an extreme shape) by its sentence.
      subject: capitalised(
        fix?.kind === 'edit' ? fix.subject : f.refs.length ? r.name(first(f)) : words.text,
      ),
      ...(words.advice && !fix ? { advice: words.advice } : {}),
      elementIds: [...new Set(elementIds)],
      fix,
    };
  });
}
