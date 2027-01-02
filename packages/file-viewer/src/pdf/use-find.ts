'use client';

// Find in a PDF (liveworkspace/docs/specs/006-media/file-viewer.md "Find"): the pages' text read from the first on, each
// kept folded once read, and every match counted as it is found. The current match is the first at or after the page
// shown, until the reader moves.

import { useEffect, useMemo, useRef, useState } from 'react';
import { MATCHES_MAX, findAll, foldParts, foldQuery, type Folded, type Match } from '../find';
import type { PdfDoc } from './doc';

/** Typing rests this long before the file is searched. */
const TYPING_MS = 160;
/** What is found is shown at most this often while the rest is read. */
const SHOW_MS = 120;

export type PageMatches = { page: number; folded: Folded; matches: Match[]; first: number };

type Found = {
  doc: PdfDoc | null;
  query: string;
  pages: PageMatches[];
  total: number;
  done: boolean;
};
const NONE: Found = { doc: null, query: '', pages: [], total: 0, done: true };

export type PdfFind = {
  byPage: ReadonlyMap<number, PageMatches>;
  total: number;
  /** The current match, or -1. */
  at: number;
  /** The page it is on. */
  page: number | null;
  searching: boolean;
  step: (dir: 1 | -1) => void;
};

export function usePdfFind(doc: PdfDoc | null, typed: string, shownPage: number): PdfFind {
  const [found, setFound] = useState<Found>(NONE);
  const [chosen, setChosen] = useState<{ query: string; at: number } | null>(null);
  const [from, setFrom] = useState(shownPage);
  const texts = useRef<{ doc: PdfDoc | null; folded: Map<number, Folded> }>({
    doc: null,
    folded: new Map(),
  });
  const shown = useRef(shownPage);
  useEffect(() => {
    shown.current = shownPage;
  }, [shownPage]);
  const query = useMemo(() => foldQuery(typed), [typed]);

  useEffect(() => {
    if (!doc || !query) return;
    let live = true;
    const read = async () => {
      if (texts.current.doc !== doc) texts.current = { doc, folded: new Map() };
      const { folded } = texts.current;
      const pages: PageMatches[] = [];
      let total = 0;
      let told = 0;
      const tell = (done: boolean) => {
        told = Date.now();
        setFound({ doc, query, pages: [...pages], total, done });
      };
      tell(false);
      setFrom(shown.current);
      for (let n = 1; n <= doc.pages && total < MATCHES_MAX; n++) {
        let text = folded.get(n);
        if (!text) {
          // A page that can't be read holds nothing to find.
          const runs = await doc.text(n).catch(() => null);
          if (!live) return;
          text = foldParts(runs?.map((run) => run.str) ?? [], (p) => runs![p]!.ends);
          if (runs) folded.set(n, text);
        }
        const matches = findAll(text, query, MATCHES_MAX - total);
        if (matches.length) {
          pages.push({ page: n, folded: text, matches, first: total });
          total += matches.length;
        }
        if (Date.now() - told > SHOW_MS) {
          tell(false);
          // The page stays quick under a long file already read.
          await new Promise((resolve) => setTimeout(resolve, 0));
          if (!live) return;
        }
      }
      tell(true);
    };
    const timer = setTimeout(() => void read(), TYPING_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [doc, query]);

  const current = query && found.query === query && found.doc === doc ? found : NONE;
  const byPage = useMemo(() => new Map(current.pages.map((p) => [p.page, p])), [current]);
  const searching = query !== '' && (current === NONE || !current.done);
  const first = current.pages.find((p) => p.page >= from)?.first ?? (searching ? -1 : 0);
  const at =
    current.total === 0
      ? -1
      : chosen?.query === query
        ? Math.min(chosen.at, current.total - 1)
        : first;
  const page = at < 0 ? null : (current.pages.findLast((p) => p.first <= at)?.page ?? null);
  return {
    byPage,
    total: current.total,
    at,
    page,
    searching,
    step: (dir) => {
      const n = current.total;
      if (n === 0) return;
      setChosen({ query, at: at < 0 ? (dir > 0 ? 0 : n - 1) : (at + dir + n) % n });
    },
  };
}
