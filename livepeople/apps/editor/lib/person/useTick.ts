import type { Action } from '@livepeople/people';
import { usePersonPage } from '@/components/person/context';
import { track } from '../telemetry';

/** Finishes an action of this person's, or reopens one. */
export function useTick(): (recordId: string, action: Action) => void {
  const { change, today } = usePersonPage();
  return (recordId, { id, doneOn }) => {
    track('Action', 'Changed', doneOn ? 'Reopened' : 'Finished');
    void change('PUT', `records/${recordId}/actions/${id}`, { doneOn: doneOn ? null : today });
  };
}
