import type { RecordDTO } from '@livemanage/api-schema';
import type { Journey } from '@livemanage/people';
import { usePersonPage } from '@/components/person/context';
import { useToast } from '@/hooks/ui/useToast';
import { refusalWords } from './usePerson';
import { currentIn } from './useSavedRecord';

const TRIES = 4;

/** One small change to a journey, made again on the newer copy when another got there first: two quick ticks, say. */
export function useJourneyChange(row: { id: string; version: number; record: Journey }) {
  const { act } = usePersonPage();
  const toast = useToast();
  return async (change: (journey: Journey) => Journey): Promise<boolean> => {
    let { version, record } = row;
    for (let left = TRIES; ; left--) {
      const answer = await act<RecordDTO>('PUT', `records/${row.id}`, {
        version,
        record: change(record),
      });
      if (answer.ok) return true;
      const now = currentIn<RecordDTO>(answer);
      if (left === 1 || now?.record.kind !== 'journey') {
        toast.error(refusalWords(answer));
        return false;
      }
      ({ version } = now);
      ({ record } = now);
    }
  };
}
