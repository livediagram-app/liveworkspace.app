// Replace (docs/specs/007-editor/find-and-replace.md "Replace"; blueprint "Data and persistence"): matches swapped for
// the new words where each text lives, the formatting kept. Pure: tabs in, tabs out, so a Replace All is one commit
// (one undo step) however many elements and tabs it touches. Held matches are passed over, and a tab or element with
// nothing replaced keeps its identity, so only what changed is saved and sent.
import {
  hasRichFormatting,
  normalizeRuns,
  runsPlainText,
  type Element,
  type Tab,
  type TextRun,
} from '@livediagram/document';
import {
  replaceInRuns,
  replaceInString,
  type TextRange,
} from '@liveworkspace/workbench/lib/find/replace-text';
import type { FindReplaceMatch } from './find-replace-search';
import type { FindReplaceTarget } from './find-replace-targets';

/** The ranges to swap in one text of one element. */
export type TextEdit = { target: FindReplaceTarget; ranges: readonly TextRange[] };

type Bag = Record<string, unknown>;

// A formatted text (a label with `richText`, a note with `noteRich`): the words change in the runs, each run keeping
// its format, and the plain text is the runs' text. Runs left with no formatting go, as an edit by hand drops them; runs
// that do not spell the plain text (a malformed save) go too, the plain text replaced on its own.
function replaceFormatted(
  next: Bag,
  plainKey: 'label' | 'note',
  runsKey: 'richText' | 'noteRich',
  text: string,
  ranges: readonly TextRange[],
  by: string,
): void {
  const runs = next[runsKey];
  if (Array.isArray(runs) && runsPlainText(runs as TextRun[]) === text) {
    const rich = normalizeRuns(replaceInRuns(runs as TextRun[], ranges, by));
    next[plainKey] = runsPlainText(rich);
    if (hasRichFormatting(rich)) next[runsKey] = rich;
    else delete next[runsKey];
    return;
  }
  next[plainKey] = replaceInString(text, ranges, by);
  delete next[runsKey];
}

/** One element with each edit's ranges swapped for `by`. Edits name texts of this element, as found on it. */
export function replaceInElement(el: Element, edits: readonly TextEdit[], by: string): Element {
  const next: Bag = { ...(el as unknown as Bag) };
  for (const { target, ranges } of edits) {
    switch (target.field) {
      case 'label':
        replaceFormatted(next, 'label', 'richText', target.text, ranges, by);
        // An arrow with no words has no label field, as clearing it by hand leaves it.
        if (el.type === 'arrow' && next.label === '') delete next.label;
        break;
      case 'note':
        replaceFormatted(next, 'note', 'noteRich', target.text, ranges, by);
        // An emptied note is no note (useEditorNotes' setNote strips it).
        if (next.note === '') {
          delete next.note;
          delete next.noteRich;
        }
        break;
      case 'cell': {
        const { r, c } = target.cell!;
        const cells = next.cells as string[][];
        next.cells = cells.map((row, ri) =>
          ri === r
            ? row.map((cell, ci) => (ci === c ? replaceInString(cell, ranges, by) : cell))
            : row,
        );
        break;
      }
      case 'pageTitle':
      case 'pageSubtitle':
      case 'code': {
        const value = replaceInString(target.text, ranges, by);
        if (value === '') delete next[target.field];
        else next[target.field] = value;
        break;
      }
    }
  }
  return next as unknown as Element;
}

export type ReplaceOutcome = {
  tabs: Tab[];
  // Matches replaced, the tabs they were on, and the matches held back.
  count: number;
  tabsChanged: number;
  held: number;
};

/** `tabs` with every match in `matches` (found on these very tabs) swapped for `by`, held ones left as they are.
 *  `refit` is handed each changed element with its tab (a text box that hugs its words fits the new ones). The same
 *  array when nothing changed. */
export function replaceMatches(
  tabs: readonly Tab[],
  matches: readonly FindReplaceMatch[],
  by: string,
  refit: (el: Element, tab: Tab) => Element = (el) => el,
): ReplaceOutcome {
  // Per tab, per element, per text: the ranges, in order (matches arrive in order and never overlap).
  const byTab = new Map<string, Map<string, Map<FindReplaceTarget, TextRange[]>>>();
  let held = 0;
  let count = 0;
  for (const m of matches) {
    if (m.target.held !== null) {
      held += 1;
      continue;
    }
    const { tabId, elementId } = m.target;
    let els = byTab.get(tabId);
    if (!els) byTab.set(tabId, (els = new Map<string, Map<FindReplaceTarget, TextRange[]>>()));
    let texts = els.get(elementId);
    if (!texts) els.set(elementId, (texts = new Map<FindReplaceTarget, TextRange[]>()));
    let ranges = texts.get(m.target);
    if (!ranges) texts.set(m.target, (ranges = []));
    ranges.push([m.start, m.end]);
    count += 1;
  }
  if (count === 0) return { tabs: tabs as Tab[], count: 0, tabsChanged: 0, held };
  let tabsChanged = 0;
  const next = tabs.map((tab) => {
    const els = byTab.get(tab.id);
    if (!els) return tab;
    tabsChanged += 1;
    const elements = tab.elements.map((el) => {
      const texts = els.get(el.id);
      if (!texts) return el;
      const edits = [...texts].map(([target, ranges]) => ({ target, ranges }));
      return refit(replaceInElement(el, edits, by), tab);
    });
    return { ...tab, elements };
  });
  return { tabs: next, count, tabsChanged, held };
}
