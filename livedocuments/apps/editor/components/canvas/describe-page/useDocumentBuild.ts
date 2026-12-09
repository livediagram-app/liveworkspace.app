'use client';

// Describe a Document's build (docs/specs/007-editor/describe-a-document.md "Build"): every row of the outline asked
// for its page, two at a time, each told the layouts the pages made so far use so none is used twice. The pages made
// are kept by their row's words, so building again after a cancel or a refusal asks only for the rest, and a row
// changed since asks again. The first refusal stops the build: every request under way is stopped and nothing more is
// spent. Nothing lands here: the pages go back to the dialog, which lands them as one edit.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { DocumentPageDraft, DraftOutline, DraftOutlineRow } from '@livedocuments/api-schema';

/** Asks for one row's page, told the layouts already used. */
export type AskPage = (
  outline: DraftOutline,
  index: number,
  used: string[],
  signal: AbortSignal,
) => Promise<DocumentPageDraft>;

export type RowStatus = 'waiting' | 'making' | 'made';

export type BuildEnd = { pages: DocumentPageDraft[] } | { error: unknown } | { cancelled: true };

// Pages asked for at once: two halves the wait of one at a time, and keeps a burst within the api's limits.
export const BUILD_AT_ONCE = 2;

/** A row as its page was asked for: its title and points (its place may change; its words make the page). */
export const rowKey = (row: DraftOutlineRow) => JSON.stringify([row.title, row.points]);

const layoutOf = (page: DocumentPageDraft) =>
  page.draft.kind === 'layout' ? page.draft.layout : null;

export function useDocumentBuild(askPage: AskPage) {
  const kept = useRef(new Map<string, DocumentPageDraft>());
  const asking = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<RowStatus[]>([]);
  useEffect(() => () => asking.current?.abort(), []);

  const madeOf = useCallback(
    (outline: DraftOutline) => outline.rows.filter((r) => kept.current.has(rowKey(r))).length,
    [],
  );

  const build = useCallback(
    async (outline: DraftOutline): Promise<BuildEnd> => {
      const controller = new AbortController();
      asking.current = controller;
      const { signal } = controller;
      const keys = outline.rows.map(rowKey);
      const now = keys.map((k): RowStatus => (kept.current.has(k) ? 'made' : 'waiting'));
      setStatus([...now]);
      const mark = (i: number, s: RowStatus) => {
        now[i] = s;
        setStatus([...now]);
      };
      const used = () =>
        keys.flatMap((k) => {
          const page = kept.current.get(k);
          const layout = page ? layoutOf(page) : null;
          return layout ? [layout] : [];
        });
      const queue = keys.flatMap((k, i) => (kept.current.has(k) ? [] : [i]));
      // A row asked again once, when the page made beside it took the same layout first.
      const again = new Set<number>();
      const stop: { failure: { error: unknown } | null } = { failure: null };
      const worker = async () => {
        while (queue.length > 0 && !stop.failure && !signal.aborted) {
          const i = queue.shift()!;
          mark(i, 'making');
          try {
            const page = await askPage(outline, i, used(), signal);
            const layout = layoutOf(page);
            if (layout && used().includes(layout) && !again.has(i)) {
              again.add(i);
              queue.unshift(i);
              continue;
            }
            kept.current.set(keys[i]!, page);
            mark(i, 'made');
          } catch (error) {
            mark(i, 'waiting');
            if (!signal.aborted && !stop.failure) {
              stop.failure = { error };
              controller.abort();
            }
          }
        }
      };
      await Promise.all(Array.from({ length: BUILD_AT_ONCE }, worker));
      if (stop.failure) return stop.failure;
      if (signal.aborted) return { cancelled: true };
      return { pages: keys.map((k) => kept.current.get(k)!) };
    },
    [askPage],
  );

  const cancel = useCallback(() => asking.current?.abort(), []);

  return { status, build, cancel, madeOf };
}
