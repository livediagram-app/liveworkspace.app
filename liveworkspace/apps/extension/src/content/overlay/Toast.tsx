// After a save (extension.md "Capture": "Saved: a toast with Open and Undo"), and the overlay's few other notes.
// It hides itself after six seconds; Undo takes back what was added.
import { useEffect, useRef, useState } from 'react';
import type { Place } from '../../shared/places';
import { rpc } from '../../ui/rpc';
import { CheckIcon, CloseIcon } from './icons';
import { TipButton } from '../../ui/TipButton';

export const TOAST_MS = 6000;

export type ToastData = {
  message: string;
  tone?: 'ok' | 'error';
  /** Where it landed, for Open. */
  link?: string;
  undo?: { place: Place; undo: unknown };
};

export function Toast({ data, onDone }: { data: ToastData; onDone: () => void }) {
  const [shown, setShown] = useState(data);
  const [busy, setBusy] = useState(false);

  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  // Six seconds from what it last said: an Undo's "Removed" gets its own six.
  useEffect(() => {
    const id = setTimeout(() => done.current(), TOAST_MS);
    return () => clearTimeout(id);
  }, [shown]);

  const undo = async () => {
    if (!shown.undo || busy) return;
    setBusy(true);
    try {
      await rpc.undoSend(shown.undo);
      setShown({ message: 'Removed' });
    } catch {
      setShown({ message: 'It could not be taken back', tone: 'error' });
    }
    setBusy(false);
  };

  const error = shown.tone === 'error';
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center px-4">
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-auto flex max-w-[min(560px,100%)] animate-rise items-center gap-2.5 rounded-xl py-2 pr-2 pl-3.5 text-[13px] font-semibold shadow-[0_20px_40px_-12px_rgba(15,23,42,0.5)] ring-1 ${
          error
            ? 'bg-white text-red-700 ring-red-200 dark:bg-slate-900 dark:text-red-400 dark:ring-red-900'
            : 'bg-emerald-50 text-emerald-900 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-100 dark:ring-emerald-800'
        }`}
      >
        {!error && (
          <span className="text-emerald-700 dark:text-emerald-400">
            <CheckIcon />
          </span>
        )}
        <span className="min-w-0 flex-1 truncate">{shown.message}</span>
        {shown.link && (
          <button
            type="button"
            onClick={() => void rpc.open({ url: shown.link as string }).then(onDone, onDone)}
            className="rounded-md px-2 py-1 underline underline-offset-2 hover:bg-emerald-100 dark:hover:bg-emerald-900"
          >
            Open
          </button>
        )}
        {shown.undo && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void undo()}
            className="rounded-md px-2 py-1 underline underline-offset-2 hover:bg-emerald-100 disabled:opacity-60 dark:hover:bg-emerald-900"
          >
            Undo
          </button>
        )}
        <TipButton
          label="Dismiss"
          onClick={onDone}
          className="size-7! rounded-md! text-current! opacity-70 hover:bg-black/5! hover:opacity-100 dark:hover:bg-white/10!"
        >
          <CloseIcon size={14} />
        </TipButton>
      </div>
    </div>
  );
}
