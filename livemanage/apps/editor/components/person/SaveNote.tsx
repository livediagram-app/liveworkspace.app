'use client';

import type { RecordDTO } from '@livemanage/api-schema';
import type { PersonRecord } from '@livemanage/people';
import { useConfirm } from '@liveworkspace/workbench/hooks/ui/useConfirm';
import { useCallback, useState } from 'react';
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

const Conflict = ({ onTheirs, onMine }: { onTheirs: () => void; onMine: () => void }) => (
  <div
    role="alert"
    className="flex flex-wrap items-center gap-3 rounded-xl bg-okay px-4 py-3 text-sm text-ink"
  >
    <p className="min-w-52 flex-1">
      Someone else changed this while you were writing. What you typed is still here.
    </p>
    <Press look="plain" onClick={onTheirs}>
      Use Theirs
    </Press>
    <Press look="own" className="!min-h-11 !text-sm" onClick={onMine}>
      Keep Mine
    </Press>
  </div>
);

/** A form's record and the version it was opened on, so a change someone else made meanwhile is never overwritten unseen.
 *  `saving` while its own save is on its way, which brings a newer version too. */
export function useOpenedOn(
  row: RecordDTO | undefined,
  saving: boolean,
  take: (theirs: PersonRecord) => void,
) {
  const [version, setVersion] = useState(row?.version ?? 0);
  const newer = !!row && !saving && row.version > version;
  return {
    version,
    newer,
    conflict: newer ? (
      <Conflict
        onTheirs={() => {
          take(row.record);
          setVersion(row.version);
        }}
        onMine={() => setVersion(row.version)}
      />
    ) : null,
  };
}

/** What is in the way of saving, with the way on. Nothing while all is well. */
export function SaveNote<T>({ saving }: { saving: Autosave<T> }) {
  if (saving.state === 'conflict')
    return <Conflict onTheirs={saving.useTheirs} onMine={saving.keepMine} />;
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

/** Saves, and answers whether what is open may go: it asks when it couldn't save. */
export function useSafeToLeave<T>({ flush }: Autosave<T>): () => Promise<boolean> {
  const confirm = useConfirm();
  return useCallback(
    async () =>
      (await flush()) ||
      confirm({
        title: 'Close Without Saving?',
        message: 'Your last changes couldn’t be saved. Closing this loses them.',
        confirmLabel: 'Close',
      }),
    [flush, confirm],
  );
}
