// What a mirror file holds against what the diagram holds (docs/specs/027-repositories/github-diagrams.md "No lost
// work", "Hostile input"). Pure. A file is a repository's word, so it is read as an import is (the envelope, every
// tab's structure, the tab cap), and three things in it are never taken: comments, which are livediagram's; an
// action's person, unless this diagram already held that action; and the row fields a tab read adds beside it.
import {
  canonicalJson,
  cutText,
  elementKindLabel,
  isRecord,
  type Element,
  type Tab,
} from '@livediagram/document';
import type { GithubFileProblemKind, GithubTabChange } from '@livediagram/api-schema';
import {
  mirrorFileText,
  parsePullFile,
  tabHashes,
  type PulledTab,
  type PullFile,
} from '@livediagram/repository-link';
import { readDocumentFile } from '../document-file';
import { jsonFaultLine } from '../../github/json-line';

/** A tab as this feature compares and writes it: its body with its id, name and folder, no comments, no row fields. */
export type KeptTab = Omit<Tab, 'folder' | 'folderColor'> & { folder?: string };
export type KeptContent = { name: string; presentation: string | null; tabs: KeptTab[] };

export type KeptFile = {
  content: KeptContent;
  // The file as written, its own bytes for each tab: a pull request changes only the tabs the person did.
  file: PullFile;
};

export type FileRead =
  { ok: true; value: KeptFile } | { ok: false; kind: GithubFileProblemKind; line: number | null };

/** A mirror file's text read for `documentId`. */
export function readKeptFile(text: string, documentId: string): FileRead {
  const no = (kind: GithubFileProblemKind, line: number | null = null): FileRead => ({
    ok: false,
    kind,
    line,
  });
  const fault = jsonFaultLine(text);
  if (fault !== null) return no('not_json', fault);
  const parsed = parsePullFile(text);
  if (!parsed.ok) return no('not_a_diagram');
  const { document } = parsed.file;
  if (document.id !== documentId) return no('other_diagram');
  if (
    new Set(document.tabs.map((t) => t.id)).size !== document.tabs.length ||
    !document.tabs.length
  )
    return no('not_a_diagram');
  const read = readDocumentFile(text, { keepIds: true });
  if (!read.ok) return no(read.failure === 'too_large' ? 'file_too_large' : 'not_a_diagram');
  const tabs = read.content.copy.tabs.map((t): KeptTab => {
    const body = JSON.parse(t.data) as Omit<Tab, 'id' | 'name'>;
    return keptTab({ ...body, id: t.id, name: t.name }, t.folder);
  });
  return {
    ok: true,
    value: {
      content: { name: document.name, presentation: read.content.presentation, tabs },
      file: parsed.file,
    },
  };
}

/** A stored or read tab as this feature holds it. */
export function keptTab(tab: Tab, folder: string | null): KeptTab {
  const {
    folder: _folder,
    folderColor: _colour,
    connection: _connection,
    ...rest
  } = tab as Tab & {
    folder?: unknown;
    folderColor?: unknown;
    connection?: unknown;
  };
  return {
    ...rest,
    elements: rest.elements.map(withoutComments),
    ...(folder ? { folder } : {}),
  };
}

function withoutComments(el: Element): Element {
  if (!('commentThread' in el)) return el;
  const { commentThread: _thread, ...rest } = el as Element & { commentThread?: unknown };
  return rest;
}

// What two versions of a tab are compared by. An action's people are left out: a file written for a reader who may not
// see an id holds a blank one, and that is no change.
const tabKey = (tab: KeptTab): string => {
  if (!tab.elements.some((el) => 'actions' in el || 'action' in el)) return canonicalJson(tab);
  return canonicalJson({ ...tab, elements: tab.elements.map(withoutActionPeople) });
};

const ACTION_PEOPLE = ['assignee', 'teamId', 'assignerId', 'assignerName'] as const;

// An element's actions, each through `each`: the list, and the one a shape may hold on its own. Null drops it.
function mapActions(
  el: Element,
  each: (action: Record<string, unknown>) => Record<string, unknown> | null,
): Element {
  const { action, actions, ...rest } = el as Element & { action?: unknown; actions?: unknown };
  if (action === undefined && actions === undefined) return el;
  const one = isRecord(action) ? each(action) : null;
  const many = (Array.isArray(actions) ? (actions as unknown[]) : []).flatMap((a) => {
    const next = isRecord(a) ? each(a) : null;
    return next ? [next] : [];
  });
  return {
    ...rest,
    ...(one ? { action: one } : {}),
    ...(many.length > 0 ? { actions: many } : {}),
  } as Element;
}

const withoutActionPeople = (el: Element): Element =>
  mapActions(el, (a) =>
    Object.fromEntries(
      Object.entries(a).filter(([k]) => !(ACTION_PEOPLE as readonly string[]).includes(k)),
    ),
  );

/** Whether two versions draw the same diagram: tabs in order, their folders, and the deck. Its name is filing, kept in
 *  the Explorer, so it alone is no change. */
export function sameContent(a: KeptContent, b: KeptContent): boolean {
  return (
    (a.presentation ?? null) === (b.presentation ?? null) &&
    a.tabs.length === b.tabs.length &&
    a.tabs.every((tab, i) => tabKey(tab) === tabKey(b.tabs[i]!))
  );
}

/** The file's tabs with what is livediagram's own put back from `held`: each element's comments, and each action's
 *  people. An action the diagram never held is dropped, since a file must not put work on anybody. */
export function withHeldParts(tabs: readonly KeptTab[], held: readonly Tab[]): KeptTab[] {
  const threads = new Map<string, unknown>();
  const actions = new Map<string, Record<string, unknown>>();
  for (const tab of held)
    for (const el of tab.elements) {
      const { commentThread } = el as { commentThread?: unknown };
      if (commentThread !== undefined) threads.set(el.id, commentThread);
      mapActions(el, (a) => {
        if (typeof a.id === 'string') actions.set(a.id, a);
        return a;
      });
    }
  return tabs.map((tab) => ({
    ...tab,
    elements: tab.elements.map((el) => {
      const thread = threads.get(el.id);
      const next = mapActions(el, (a) => {
        const own = typeof a.id === 'string' ? actions.get(a.id) : undefined;
        if (!own) return null;
        const people = ACTION_PEOPLE.filter((k) => own[k] !== undefined).map((k) => [k, own[k]]);
        const rest = Object.entries(a).filter(
          ([k]) => !(ACTION_PEOPLE as readonly string[]).includes(k),
        );
        return Object.fromEntries([...rest, ...people]) as Record<string, unknown>;
      });
      return thread === undefined ? next : ({ ...next, commentThread: thread } as Element);
    }),
  }));
}

const NAMES_LISTED = 3;
const NAME_MAX = 40;

function nameOf(el: Element): string {
  const { label, text } = el as { label?: unknown; text?: unknown };
  const words = typeof label === 'string' && label.trim() ? label : text;
  const line = typeof words === 'string' ? words.trim().split('\n')[0]!.trim() : '';
  return line ? cutText(line, NAME_MAX) : elementKindLabel(el);
}

/** What changed from `before` to `after`, tab by tab, for the panel and the pull request. */
export function changesOf(before: KeptContent, after: KeptContent): GithubTabChange[] {
  const was = new Map(before.tabs.map((t) => [t.id, t]));
  const now = new Set(after.tabs.map((t) => t.id));
  const names = (els: readonly Element[]) => els.slice(0, NAMES_LISTED).map(nameOf);
  const out: GithubTabChange[] = [];
  for (const tab of after.tabs) {
    const old = was.get(tab.id);
    if (!old) {
      out.push({
        tab: tab.name,
        kind: 'added',
        added: names(tab.elements),
        removed: [],
        changed: [],
        total: tab.elements.length,
      });
      continue;
    }
    if (tabKey(old) === tabKey(tab)) continue;
    const oldEls = new Map(old.elements.map((el) => [el.id, el]));
    const ids = new Set(tab.elements.map((el) => el.id));
    const added = tab.elements.filter((el) => !oldEls.has(el.id));
    const changed = tab.elements.filter((el) => {
      const o = oldEls.get(el.id);
      return (
        o !== undefined &&
        canonicalJson(withoutActionPeople(o)) !== canonicalJson(withoutActionPeople(el))
      );
    });
    const removed = old.elements.filter((el) => !ids.has(el.id));
    const total = added.length + changed.length + removed.length;
    out.push({
      tab: tab.name,
      kind: total === 0 && old.name !== tab.name ? 'renamed' : 'changed',
      added: names(added),
      removed: names(removed),
      changed: names(changed),
      total,
    });
  }
  for (const tab of before.tabs)
    if (!now.has(tab.id))
      out.push({
        tab: tab.name,
        kind: 'removed',
        added: [],
        removed: names(tab.elements),
        changed: [],
        total: tab.elements.length,
      });
  return out;
}

/** The revision and row fields a tab read carries, as a mirror file writes them beside the tab. */
export type TabRowFields = { rev: number; updatedAt: number };

/**
 * The mirror file for `content`: `base`'s own bytes for every tab that is still as it was, and the rest written as the
 * CLI writes them, so the pull request's diff is the change alone.
 */
export async function writeKeptFile(
  base: KeptFile,
  content: KeptContent,
  rows: ReadonlyMap<string, TabRowFields>,
  documentId: string,
  // A changed tab as the person writing it may read it, as the CLI's own files are written.
  asReader: (tab: Tab) => Tab,
): Promise<{ text: string; file: PullFile }> {
  const was = new Map(base.content.tabs.map((t, i) => [t.id, { tab: t, i }]));
  const filed = new Map(base.file.document.tabs.map((t) => [t.id, t]));
  const pulled: Record<string, PulledTab> = {};
  const tabs: Tab[] = [];
  for (const [orderIndex, tab] of content.tabs.entries()) {
    const old = was.get(tab.id);
    const record = base.file.livediagramSync.tabs[tab.id];
    const theirs = filed.get(tab.id);
    if (old && record && theirs && old.i === orderIndex && tabKey(old.tab) === tabKey(tab)) {
      tabs.push(theirs);
      pulled[tab.id] = record;
      continue;
    }
    const row = rows.get(tab.id) ?? { rev: 1, updatedAt: 0 };
    const written = asReader({ ...tab, documentId, orderIndex, ...row } as unknown as Tab);
    tabs.push(written);
    pulled[tab.id] = { rev: row.rev, ...(await tabHashes(written)) };
  }
  const file: PullFile = {
    ...base.file,
    document: {
      ...base.file.document,
      name: content.name,
      presentation: content.presentation,
      tabs,
    },
    livediagramSync: { ...base.file.livediagramSync, tabs: pulled },
  };
  return { text: mirrorFileText(file), file };
}
