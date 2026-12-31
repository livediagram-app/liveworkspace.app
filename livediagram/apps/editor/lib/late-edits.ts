// What this editor had not saved when a diagram kept in GitHub locked under it (docs/specs/027-repositories/
// github-diagrams.md "Unsaved when it locks"): what to send for History, and what a person can copy when it can't go
// there, both worked out from the tabs on screen and the ones last saved.
import { firstDeck, parseStoredPresentation, type Element, type Tab } from '@livediagram/document';
import { clipboardWriteFor } from './clipboard-payload';
import { stripUiTabFields } from './api/core';

/** As `POST /api/documents/<id>/github/late` takes it. */
export type LateEditsBody = {
  tabs: Tab[];
  order?: { id: string; name: string; folder: string | null }[];
  presentation?: string | null;
};

/** For the clipboard: the changed elements as a copy of them would be, and the changed words. Null for none. */
export type LateCopy = { elements: string | null; words: string | null };

export type LateEdits = {
  body: LateEditsBody;
  copy: LateCopy;
  /** The words of a form nobody had finished, which went nowhere: only a copy can keep them. */
  unfinished?: string;
};

/** What differs, as computeTabSaveDiff found it. */
type Changed = {
  changedTabs: readonly Tab[];
  deletedIds: readonly string[];
  orderChanged: boolean;
};

const wordsOf = (el: Element): string[] => {
  const { label, text, note, code, cells } = el as Record<string, unknown>;
  const all = [
    label,
    text,
    note,
    code,
    ...(Array.isArray(cells) ? (cells as unknown[]).flat() : []),
  ];
  return all.filter((w): w is string => typeof w === 'string' && w.trim() !== '');
};

/** The elements of `tab` that `was` doesn't hold as they are. Unchanged ones keep their identity through an edit. */
export function changedElements(tab: Tab, was: Tab | undefined): Element[] {
  const old = new Map(was?.elements.map((el) => [el.id, el]));
  return tab.elements.filter((el) => {
    const o = old.get(el.id);
    return o !== el && (o === undefined || JSON.stringify(o) !== JSON.stringify(el));
  });
}

export function lateEditsOf(input: {
  tabs: readonly Tab[];
  saved: readonly Tab[];
  changed: Changed;
  /** The deck, when a change to it was not saved. */
  presentation?: string | null;
}): LateEdits {
  const { tabs, saved, changed, presentation } = input;
  const before = new Map(saved.map((t) => [t.id, t]));
  const elements = changed.changedTabs.flatMap((t) => changedElements(t, before.get(t.id)));
  const names = tabs.filter((t) => before.get(t.id)?.name !== t.name).map((t) => t.name);
  const slides = firstDeck(parseStoredPresentation(presentation)).slides;
  const fits = elements.length > 0 ? clipboardWriteFor(elements, '') : null;
  const payload = fits && !fits.inAppOnly ? fits.text : null;
  const words = [
    ...elements.flatMap(wordsOf),
    ...names,
    ...slides.flatMap((s) => [s.name, s.notes].filter((w): w is string => !!w?.trim())),
  ];
  const restructured = changed.orderChanged || changed.deletedIds.length > 0 || names.length > 0;
  return {
    body: {
      tabs: changed.changedTabs.map((t) => stripUiTabFields(t)),
      ...(restructured
        ? { order: tabs.map((t) => ({ id: t.id, name: t.name, folder: t.folder ?? null })) }
        : {}),
      ...(presentation === undefined ? {} : { presentation }),
    },
    copy: { elements: payload, words: words.length > 0 ? words.join('\n') : null },
  };
}

// ---------- Across a reload ----------

/** What a page about to load again leaves to be said once it has. */
export type LateNote = {
  documentId: string;
  outcome: 'history' | 'refused' | 'unsent';
  tabIds: string[];
  /** Null once all of them are in History. */
  edits: LateEdits | null;
};

const NOTE_KEY = 'livediagram:github-late:v1';

/** False when this browser could not hold it: say it before the page goes. */
export function leaveLateNote(note: LateNote): boolean {
  try {
    window.sessionStorage.setItem(NOTE_KEY, JSON.stringify(note));
    return true;
  } catch {
    return false;
  }
}

export function takeLateNote(documentId: string): LateNote | null {
  try {
    const raw = window.sessionStorage.getItem(NOTE_KEY);
    if (raw === null) return null;
    const note = JSON.parse(raw) as LateNote;
    if (note.documentId !== documentId) return null;
    window.sessionStorage.removeItem(NOTE_KEY);
    return note;
  } catch {
    return null;
  }
}
