'use client';

// Reads something again soon after it changes, wherever the change was made.
import { useEffect, useInsertionEffect, useRef, type RefObject } from 'react';
import { API_BASE, apiFetch, apiHeaders } from '../api/core';
import { isKeptHere } from '../offline/kept';
import type { AskAs } from '../person/client';
import { foldReads } from './fold';
import { listen, type Ticket } from './listen';

/** What to listen to: one person's file, or the list of a space. */
export type LiveTo = { person: string } | { space: string };

async function askTicket(to: LiveTo, { who, shareCode, password }: AskAs): Promise<Ticket> {
  if ('person' in to && (await isKeptHere(to.person))) return 'refused';
  const [path, body] =
    'person' in to
      ? [`/persons/${encodeURIComponent(to.person)}/live`, undefined]
      : ['/live', JSON.stringify(to)];
  const headers = new Headers(await apiHeaders(who.id, { body: body !== undefined }));
  if (shareCode) headers.set('X-Share-Code', shareCode);
  if (password) headers.set('X-Share-Password', password);
  const res = await apiFetch(
    `${API_BASE}${path}`,
    { method: 'POST', headers, ...(body ? { body } : {}) },
    { fenced: false },
  );
  // Any other answer is no word on who may listen, so it is asked again soon.
  if (!res.ok) return [403, 404, 409, 410].includes(res.status) ? 'refused' : null;
  const { path: at, lastsMs } = (await res.json()) as { path: string; lastsMs: number };
  const url = new URL(`${API_BASE}${at}`, window.location.href);
  url.protocol = url.protocol.replace('http', 'ws');
  return { url: url.href, lastsMs };
}

/** Calls `read` after a change, many folded into few, and answers whether changes are being heard. `to` null listens to
 *  nothing. `have`: the save time of what is on screen, so a page doesn't read its own save twice. */
export function useLive(
  to: LiveTo | null,
  as: AskAs | null,
  { read, have }: { read: () => void; have?: () => number },
): RefObject<boolean> {
  const hearing = useRef(false);
  const latest = useRef({ read, have });
  useInsertionEffect(() => {
    latest.current = { read, have };
  });
  const what = to && JSON.stringify(to);
  const { shareCode, password } = as ?? {};
  const whoId = as?.who.id;
  useEffect(() => {
    if (!what || !whoId) return;
    let newest = 0;
    const reads = foldReads(() => {
      const news = newest;
      newest = 0;
      if (news > (latest.current.have?.() ?? 0)) latest.current.read();
    });
    const stop = listen(
      () =>
        askTicket(JSON.parse(what) as LiveTo, {
          who: { id: whoId, name: '' },
          shareCode,
          password,
        }),
      {
        changed: (version) => {
          newest = Math.max(newest, version ?? Infinity);
          reads.ask();
        },
        hearing: (now) => {
          hearing.current = now;
        },
      },
    );
    return () => {
      stop();
      reads.stop();
      hearing.current = false;
    };
  }, [what, whoId, shareCode, password]);
  return hearing;
}
