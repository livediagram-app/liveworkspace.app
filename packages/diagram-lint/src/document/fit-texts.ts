// The fit before AI's pages show (docs/specs/007-editor/describe-a-document.md "Checked before they show"; blueprint
// "The fit"): every text of the new pages whose words need more lines than its box holds is set a size smaller, down to
// FIT_MIN_PX, then cut at a word with an ellipsis, measured as the lint measures it (text-overflow.ts,
// label-overflow.ts); then the lint runs over the tab, and texts of the new pages it still finds printed over another
// are set smaller too, a few rounds at most. What is left is answered, for the build to refuse or the eval to fail.
// Pure.
import type { LintFinding } from '@liveworkspace/api-schema/pages-lint';
import { fontSizeFor, labelTextScale, type Element, type Tab } from '@liveworkspace/document-model';
import { prepareLintContext, refOf } from './context';
import { labelLinesOf } from './checks/label-overflow';
import { textFits } from './checks/text-overflow';
import { lintTab } from './lint';

// The smallest a fitted text is drawn: a body size still read across a room. Layout texts start at 22px and up.
export const FIT_MIN_PX = 16;
// Each step down: a tenth smaller, so a heading two lines too long reaches a fit in two or three steps.
const FIT_STEP = 0.9;
// Rounds of the whole-tab lint for texts printed over each other.
const FIT_LINT_ROUNDS = 3;

const quiet = () => {};

type Labelled = Element & { label: string; textSize?: unknown; width: number; height: number };

const labelled = (el: Element): el is Labelled =>
  typeof (el as { label?: unknown }).label === 'string' &&
  (el as { label: string }).label.trim() !== '' &&
  (el.type === 'text' || el.type === 'shape');

const fits = (el: Labelled) => {
  if (el.textSize === 'scale') return true;
  if (el.type === 'text') return textFits(el);
  const { lines, holds } = labelLinesOf(el as Parameters<typeof labelLinesOf>[0], el.label);
  return lines <= holds;
};

/** The size a text is drawn at: its size (a preset's px, or an exact px) times its layout's scale. */
export function drawnPx(el: Element & { textSize?: unknown }): number {
  return fontSizeFor(el.textSize) * labelTextScale(el);
}

/** One size smaller, as an exact px a tenth down, or null once that would draw it under FIT_MIN_PX. */
function smaller(el: Labelled): number | null {
  const px = fontSizeFor(el.textSize);
  const next = Math.floor(px * FIT_STEP);
  return drawnPx({ ...el, textSize: next }) >= FIT_MIN_PX ? next : null;
}

/** The text cut at a word with an ellipsis to the most words that still fit, else as it was. */
function cut(el: Labelled): Labelled {
  // Where each word ends, so the cut keeps the text's own line breaks (a drafted list stays a list).
  const ends = [...el.label.matchAll(/\S+/g)].map((m) => m.index + m[0].length);
  let lo = 1;
  let hi = ends.length - 1;
  let best: Labelled | null = null;
  // The most words that fit, by halves: a long paragraph is measured a dozen times, not once a word.
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const trial = {
      ...el,
      label: `${el.label.slice(0, ends[mid - 1]).replace(/[,;:.]$/, '')}…`,
    };
    if (fits(trial)) {
      best = trial;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return best ?? el;
}

/** One element fitted: smaller until it fits or reaches the smallest, then cut. */
export function fitElement(el: Labelled): Labelled {
  let current = el;
  while (!fits(current)) {
    const next = smaller(current);
    if (next === null) return cut(current);
    current = { ...current, textSize: next };
  }
  return current;
}

const OVERFLOW_CODES = new Set(['text-overflow', 'label-overflow']);

/** The findings that touch these elements: an error of any kind, or text over its box or over other text. */
export function draftedFindings(tab: Tab, elementIds: readonly string[]): LintFinding[] {
  const report = lintTab(tab, { log: quiet });
  const ctx = prepareLintContext(tab);
  const refs = new Set(elementIds.map((id) => refOf(ctx, id)));
  return report.findings.filter(
    (f) =>
      f.refs.some((r) => refs.has(r)) && (f.severity === 'error' || OVERFLOW_CODES.has(f.code)),
  );
}

/** The tab with every text of `elementIds` fitted to its box and kept off the others, and what the lint still finds. */
export function fitDraftedTexts(
  tab: Tab,
  elementIds: readonly string[],
): { tab: Tab; findings: LintFinding[] } {
  const ids = new Set(elementIds);
  let current: Tab = {
    ...tab,
    elements: tab.elements.map((el) => (ids.has(el.id) && labelled(el) ? fitElement(el) : el)),
  };
  let findings = draftedFindings(current, elementIds);
  for (let round = 0; round < FIT_LINT_ROUNDS && findings.length > 0; round += 1) {
    const ctx = prepareLintContext(current);
    const idOfRef = new Map(elementIds.map((id) => [refOf(ctx, id), id]));
    // The first new text a finding names (the upper of two printed over each other) is set smaller.
    // Every finding names one: draftedFindings keeps only those touching the new texts.
    const shrink = new Set(
      findings.map((f) => f.refs.map((r) => idOfRef.get(r)).find((x) => x !== undefined)),
    );
    let changed = false;
    current = {
      ...current,
      elements: current.elements.map((el) => {
        if (!shrink.has(el.id) || !labelled(el)) return el;
        const next = smaller(el);
        if (next === null) return el;
        changed = true;
        return { ...el, textSize: next };
      }),
    };
    if (!changed) break;
    findings = draftedFindings(current, elementIds);
  }
  return { tab: current, findings };
}
