'use client';

// A PDF opened for the viewer (liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens", "An address that
// runs out"): its address asked for, PDF.js loaded, the document opened, its progress told. `renew` opens it again at a
// fresh address behind the pages shown.

import { useCallback, useEffect, useRef, useState } from 'react';
import { failureOf, type Failure } from '../failure';
import { useFrame } from '../frame';
import type { ViewerFile } from '../types';
import { PdfFailed, type PdfDoc } from './doc';

/** How much of a file opening it usually reads: what the bar fills over. */
const OPENING_BYTES = 3 * 1024 * 1024;
/** A document opened again and failing still is not opened a third time at once. */
const RENEW_AGAIN_MS = 30_000;

const openPdf = async (...args: Parameters<typeof import('./pdfjs').openPdf>) =>
  (await import('./pdfjs')).openPdf(...args);

const why = (error: unknown): Failure =>
  error instanceof PdfFailed ? error.why : failureOf(error);

// An address kept from earlier may have run out, which only reading it tells.
const mayHaveRunOut = (error: unknown) =>
  error instanceof PdfFailed && error.status !== undefined && error.why === 'gone';

export type OpenedPdf = {
  doc: PdfDoc | null;
  /** 0 to 1 while it opens. */
  progress: number;
  /** A page could not be read: the address may have run out. False when it was asked for only just now. */
  renew: () => boolean;
};

export function usePdf(file: ViewerFile): OpenedPdf {
  const { client, report } = useFrame();
  const { id, share = null } = file;
  const size = file.file.size;
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [progress, setProgress] = useState(0);
  const [round, setRound] = useState(0);
  const renewedAt = useRef(0);

  useEffect(() => {
    const stop = new AbortController();
    const { signal } = stop;
    const open = async (again: boolean) => {
      const { url } = await client.address(id, share, again);
      signal.throwIfAborted();
      return openPdf({
        source: { url },
        signal,
        onProgress: (loaded, total) => {
          const wanted = Math.max(1, Math.min(total || size || OPENING_BYTES, OPENING_BYTES));
          if (!signal.aborted) setProgress((was) => Math.max(was, Math.min(1, loaded / wanted)));
        },
      });
    };
    open(round > 0)
      .catch((error: unknown) => {
        if (signal.aborted || round > 0 || !mayHaveRunOut(error)) throw error;
        return open(true);
      })
      .then((opened) => {
        if (signal.aborted) return opened.destroy();
        setDoc((was) => {
          was?.destroy();
          return opened;
        });
        report(id, 'ready', { pages: opened.pages });
      })
      .catch((error: unknown) => {
        if (!signal.aborted) report(id, why(error));
      });
    return () => stop.abort();
  }, [client, report, id, share, size, round]);

  // The document goes with the view.
  const held = useRef<PdfDoc | null>(null);
  useEffect(() => {
    held.current = doc;
  }, [doc]);
  useEffect(
    () => () => {
      held.current?.destroy();
      held.current = null;
    },
    [],
  );

  const renew = useCallback(() => {
    const now = Date.now();
    if (now - renewedAt.current < RENEW_AGAIN_MS) return false;
    renewedAt.current = now;
    setRound((n) => n + 1);
    return true;
  }, []);

  return { doc, progress, renew };
}
