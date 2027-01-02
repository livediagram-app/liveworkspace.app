// Actions whose person sends them to a board become cards there (docs/specs/006-person/records.md "Where actions go").
import { actionsOf, sourceWord } from '@livemanage/people';
import { IndexError, type PlanSend, type PlanSendCardInput } from '@liveworkspace/index-client';
import {
  addSends,
  refPart,
  setSendSource,
} from '@liveworkspace/workbench/components/send-to-plan/send-store';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useEffect, useEffectEvent, useRef } from 'react';
import { useToast } from '@/hooks/ui/useToast';
import { usePersonPage, useCan } from '@/components/person/context';

/** As many as one request takes. */
const AT_ONCE = 20;

/** Runs while the page is open and nothing is over it, so an action still being typed is never sent. */
export function useSendActions() {
  const { person, as, offline, over, act, members, membersRead } = usePersonPage();
  const can = useCan();
  const toast = useToast();
  const signedIn = !offline && as.who.id !== '';
  const source = signedIn ? person.id : null;
  const { shareCode: code, password } = as;
  useEffect(() => {
    setSendSource(source, code ? { code, password: password ?? null } : null);
    return () => setSendSource(null);
  }, [source, code, password]);

  const { actionsTo } = person.details;
  const to = actionsTo === 'file' ? null : actionsTo;
  const waiting =
    signedIn && membersRead && can('edit') && !over && to
      ? actionsOf(person.records)
          .filter(({ action }) => !action.doneOn && !action.sentTo)
          .slice(0, AT_ONCE)
      : [];
  const board = to ? [to.planId, to.board, to.column].join('\n') : '';
  const due = to ? `${board} ${waiting.map((w) => w.action.id).join(' ')}` : '';
  const busy = useRef(false);
  // A board that said no is asked again when the page is next opened, or another is picked. One that couldn't be reached
  // is asked again with the next change.
  const refused = useRef<string | null>(null);
  const send = useEffectEvent(async () => {
    if (!to || waiting.length === 0 || busy.current || refused.current === board) return;
    busy.current = true;
    // A name the plan can match, or none: a card never goes to "You" or "Someone in Your Team".
    const nameOf = (assignee: string | null) =>
      assignee === null
        ? person.name
        : assignee === as.who.id
          ? as.who.name
          : members.find((m) => m.userId === assignee)?.name;
    const sent = async (ids: readonly string[]) => {
      for (const { recordId, action } of waiting)
        if (ids.includes(action.id))
          await act('PUT', `records/${recordId}/actions/${action.id}`, { sentTo: to.planId });
    };
    const cards = waiting.map(({ recordId, action }): PlanSendCardInput => {
      const assignee = nameOf(action.assignee);
      const kind = person.records.find((r) => r.id === recordId)?.record.kind;
      return {
        title: action.text,
        ...(assignee ? { assignee } : {}),
        ...(action.due ? { due: action.due } : {}),
        places: [
          {
            app: 'livemanage',
            itemId: person.id,
            kind: 'action',
            tabId: null,
            elementId: recordId,
            part: action.id,
            label: sourceWord(kind),
            text: action.text,
          },
        ],
      };
    });
    try {
      const { sends } = await indexClient.sendToPlan(to.planId, {
        board: to.board,
        column: to.column,
        cards,
      });
      addSends(sends);
      await sent(waiting.map(({ action }) => action.id));
    } catch (err) {
      const had = err instanceof IndexError && err.code === 'already_sent';
      const send = had ? (err.detail?.send as PlanSend | undefined) : undefined;
      if (send) await sent([refPart(send.ref)]);
      else {
        const no = err instanceof IndexError && err.status >= 400 && err.status < 500;
        if (no) refused.current = board;
        toast.error(
          no
            ? 'New actions didn’t reach their board. Check it in Details.'
            : 'New actions didn’t reach their board. They go with your next change.',
        );
      }
    } finally {
      busy.current = false;
    }
  });
  useEffect(() => {
    void send();
  }, [due]);
}
