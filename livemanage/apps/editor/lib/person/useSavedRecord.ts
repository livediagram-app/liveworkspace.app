'use client';

// A record being written: added on its first save, then changed. Nothing is added until something is written.
import type { RecordDTO } from '@livemanage/api-schema';
import type { PersonRecord } from '@livemanage/people';
import { useRef, useState } from 'react';
import { track } from '@/lib/telemetry';
import type { Refusal } from './client';
import { useAutosave, type SaveAnswer } from './useAutosave';
import type { Act } from './usePerson';

/** The copy someone else saved, in a conflict's answer. */
export const currentIn = <T>({ status, body }: Refusal): T | undefined =>
  status === 409 && body.error === 'conflict' ? (body.current as T) : undefined;

export function useSavedRecord<R extends PersonRecord>({
  records,
  recordId,
  blank,
  act,
  tidy,
}: {
  records: readonly RecordDTO[];
  recordId: string | null;
  blank: R;
  act: Act;
  /** What is sent: the record without the rows that are still empty. */
  tidy: (record: R) => R;
}) {
  const [id, setId] = useState(recordId);
  // The same, for a save that starts before the page has drawn the one that added it.
  const known = useRef(recordId);
  const [start] = useState(blank);
  const row = records.find((r) => r.id === id);
  const saving = useAutosave<R>(
    row ? { value: row.record as R, version: row.version } : { value: start, version: 0 },
    async (value, version): Promise<SaveAnswer<R>> => {
      const record = tidy(value);
      const answer = known.current
        ? await act<RecordDTO>('PUT', `records/${known.current}`, { version, record })
        : await act<RecordDTO>('POST', 'records', { record });
      if (answer.ok) {
        if (!known.current && record.kind === 'catchup') track('Record', 'Created', 'Catchup');
        known.current = answer.body.id;
        setId(answer.body.id);
        return { ok: true, saved: { version: answer.body.version, value } };
      }
      const current = currentIn<RecordDTO>(answer);
      return {
        ok: false,
        refusal: answer,
        ...(current ? { current: { version: current.version, value: current.record as R } } : {}),
      };
    },
  );
  /** Its id, saving it first where it has none, for something else to name. Null where it couldn't be saved. */
  const ensureId = async (): Promise<string | null> => {
    if (known.current) return known.current;
    saving.change((now) => now);
    return (await saving.flush()) ? known.current : null;
  };
  return { id, row, saving, ensureId };
}
