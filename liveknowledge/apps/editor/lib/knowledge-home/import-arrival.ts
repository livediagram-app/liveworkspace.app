// The import source an arrival asked for (arrival-handoff.ts, a `/new?import=` link): kept for the Import dialog the
// arrival opens, which starts on that source's steps rather than the list (docs/specs/020-import-export/
// knowledgebase-import.md "Where it is offered"). Read once.
import type { ImportSource } from '@liveknowledge/knowledge-import';

const SOURCES: readonly ImportSource[] = ['notion', 'confluence', 'markdown-folder'];

let pending: ImportSource | null = null;

/** The source a `?import=` value names, or null. */
export function importSourceOf(value: string | null | undefined): ImportSource | null {
  return SOURCES.find((s) => s === value) ?? null;
}

export function setPendingImportSource(source: ImportSource | null): void {
  pending = source;
}

/** The source asked for, once: the dialog's first render takes it. */
export function takePendingImportSource(): ImportSource | null {
  const source = pending;
  pending = null;
  return source;
}
