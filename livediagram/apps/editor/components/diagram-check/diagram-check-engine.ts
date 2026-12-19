// Diagram Check's engine, loaded as a chunk of its own (docs/specs/008-canvas/diagram-check.md "How it checks",
// "Fixes"): the check of a tab, and a fix run on the tab through the agents' own edit engine. Pure.

import { applyEditOperations, parseEditOperations } from '@livediagram/edit-operations';
import type { Element, Tab } from '@livediagram/document';

export { checkTab } from '@livediagram/diagram-lint';

/** The tab's elements with the fix's operation applied, or null when it no longer applies (someone moved or deleted
 *  what it names, a locked element). */
export function applyFixLine(tab: Tab, line: string): Element[] | null {
  const parsed = parseEditOperations(line);
  if ('errors' in parsed) return null;
  const outcome = applyEditOperations(tab, parsed.operations);
  if ('errors' in outcome) return null;
  return outcome.tab.elements;
}

/** Fix All (diagram-check.md "Fixes"): each line run in turn on the tab the one before left, one that no longer
 *  applies skipped. The elements after and how many applied, or null when none did. */
export function applyFixLines(
  tab: Tab,
  lines: readonly string[],
): { elements: Element[]; applied: number } | null {
  let at = tab;
  let applied = 0;
  for (const line of lines) {
    const next = applyFixLine(at, line);
    if (!next) continue;
    at = { ...at, elements: next };
    applied += 1;
  }
  return applied ? { elements: at.elements, applied } : null;
}
