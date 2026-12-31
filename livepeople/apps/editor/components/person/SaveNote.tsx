'use client';

import { useConfirm } from '@liveworkspace/workbench/hooks/ui/useConfirm';
import type { Autosave } from '@/lib/person/useAutosave';
import { refusalWords } from '@/lib/person/usePerson';
import { Press } from './bits';

const WORDS = {
  saved: 'Saved',
  saving: 'Saving…',
  conflict: 'Not saved',
  failed: 'Not saved',
} as const;

export const SaveWords = ({ state }: { state: Autosave<unknown>['state'] }) => (
  <span role="status">{WORDS[state]}</span>
);

/** What is in the way of saving, with the way on. Nothing while all is well. */
export function SaveNote<T>({ saving }: { saving: Autosave<T> }) {
  if (saving.state === 'conflict')
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-3 rounded-xl bg-okay px-4 py-3 text-sm text-ink"
      >
        <p className="min-w-52 flex-1">
          Someone else changed this while you were writing. What you typed is still here.
        </p>
        <Press look="plain" onClick={saving.useTheirs}>
          Use Theirs
        </Press>
        <Press look="own" className="!min-h-11 !text-sm" onClick={saving.keepMine}>
          Keep Mine
        </Press>
      </div>
    );
  if (saving.state !== 'failed' || !saving.refusal) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-xl bg-bad px-4 py-3 text-sm text-ink"
    >
      <p className="min-w-52 flex-1">{refusalWords(saving.refusal)}</p>
      <Press look="plain" onClick={() => void saving.flush()}>
        Try Again
      </Press>
    </div>
  );
}

/** Saves, then closes; asks first when it couldn't. */
export function useSafeClose<T>(saving: Autosave<T>, onClose: () => void) {
  const confirm = useConfirm();
  return async () => {
    if (
      (await saving.flush()) ||
      (await confirm({
        title: 'Close Without Saving?',
        message: 'Your last changes couldn’t be saved. Closing this loses them.',
        confirmLabel: 'Close',
      }))
    )
      onClose();
  };
}
