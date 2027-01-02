'use client';

// One person's file on screen: loaded, kept fresh while it is looked at, and changed one request at a time.
import type { PersonDTO } from '@livemanage/api-schema';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLive } from '../live/useLive';
import { noteItemLoadEnded, itemLoadOrigin, startEditorTiming } from '../telemetry';
import { askPerson, type Answered, type AskAs } from './client';

type PersonState =
  | { status: 'loading' }
  | { status: 'missing' | 'password' | 'trashed' | 'archived' | 'failed' }
  | { status: 'ready'; person: PersonDTO };

/** How often a page that is being looked at asks for what others changed, and how seldom while it is told of them. */
const REFRESH_MS = 30_000;
const TOLD_REFRESH_MS = 5 * 60_000;

/** Sends one change, then reads the file again. The answer is the request's own. */
export type Act = <T = unknown>(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
) => Promise<Answered<T>>;

export function statusOf(status: number, error?: string): Exclude<PersonState['status'], 'ready'> {
  if (status === 410) return 'trashed';
  if (status === 409 && error === 'archived') return 'archived';
  if (error === 'password_required' || error === 'password_invalid') return 'password';
  if (status === 404 || status === 403) return 'missing';
  return 'failed';
}

export function usePerson(id: string, as: AskAs | null) {
  const [state, setState] = useState<PersonState>({ status: 'loading' });
  const { who, shareCode, password } = as ?? {};
  const [whoId, whoName] = [who?.id, who?.name];
  // The newest read wins, so a slow one never puts older records back.
  const reads = useRef(0);
  const readAt = useRef(0);
  const shown = state.status === 'ready' ? state.person : null;

  const reload = useCallback(async () => {
    if (whoId === undefined) return;
    const read = ++reads.current;
    readAt.current = Date.now();
    const answer = await askPerson<PersonDTO>(
      id,
      { who: { id: whoId, name: whoName ?? '' }, shareCode, password },
      'GET',
    ).catch(() => ({ ok: false as const, status: 0, body: {} as { error?: string } }));
    if (read !== reads.current) return;
    if (answer.ok) return setState({ status: 'ready', person: answer.body });
    const status = statusOf(answer.status, answer.body.error);
    // A lost connection leaves what is already on screen; losing access doesn't.
    setState((now) => (status === 'failed' && now.status === 'ready' ? now : { status }));
  }, [id, whoId, whoName, shareCode, password]);

  const told = useLive(shown && { person: id }, as, {
    read: () => void reload(),
    have: () => shown?.savedAt ?? 0,
  });

  useEffect(() => {
    const timing = startEditorTiming('ItemLoad', { from: itemLoadOrigin() });
    // oxlint-disable-next-line react/set-state-in-effect -- what is shown waits on the server's answer
    void reload().then(() => {
      timing.end();
      noteItemLoadEnded();
    });
    const refresh = () => {
      if (document.visibilityState === 'visible') void reload();
    };
    const timer = window.setInterval(() => {
      if (!told.current || Date.now() - readAt.current >= TOLD_REFRESH_MS) refresh();
    }, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [reload, told]);

  const act: Act = useCallback(
    async <T>(method: string, path: string, body?: unknown): Promise<Answered<T>> => {
      if (whoId === undefined) return { ok: false, status: 401, body: {} };
      const answer = await askPerson<T>(
        id,
        { who: { id: whoId, name: whoName ?? '' }, shareCode, password },
        method,
        path,
        body,
      ).catch((): Answered<T> => ({ ok: false, status: 0, body: {} }));
      // After a refusal too: a conflict means there is something newer to show.
      await reload();
      return answer;
    },
    [id, whoId, whoName, shareCode, password, reload],
  );

  return { state, act, reload };
}

/** What a refusal is, in words. */
export function refusalWords({ status, body }: { status: number; body: { error?: string } }) {
  if (status === 0) return 'You seem to be offline. Nothing was lost: try again in a moment.';
  if (body.error === 'conflict')
    return 'Someone changed this while you were writing. Save again to keep your version.';
  if (body.error === 'file_full') return 'This person’s file is full. Remove something first.';
  if (body.error?.startsWith('too_many_')) return 'That is as many as one person can have.';
  if (body.error === 'invalid')
    return 'Something here is too long or isn’t filled in right. Nothing was lost: change it and try again.';
  if (status === 403) return 'You can look at this person but not change that.';
  if (status === 404) return 'That is no longer here.';
  return 'That didn’t save. Try again in a moment.';
}
