'use client';
// The window's list (docs/specs/040-publishing/enquiries.md "Enquiries, the window"): 50 at a time, newest first, asked
// again as the filter, the form or the search changes and as the person comes back to the tab. What one enquiry's own
// buttons change is put in place at once.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EnquiriesAnswer, EnquiryFilter, EnquiryRow } from '@livesites/api-schema/enquiries';
import { enquiriesApi, type EnquiriesWho } from './enquiries-client';

/** How long after the last key the search asks. */
const SEARCH_WAIT_MS = 250;

export type EnquiriesList = {
  status: 'loading' | 'ready' | 'failed';
  rows: readonly EnquiryRow[];
  counts: EnquiriesAnswer['counts'];
  forms: EnquiriesAnswer['forms'];
  more: boolean;
  /** The next page is on its way; `moreFailed`: it didn't come. */
  fetching: boolean;
  moreFailed: boolean;
  next: () => void;
  reload: () => void;
  put: (row: EnquiryRow) => void;
  drop: (id: string) => void;
};

const NO_COUNTS = { all: 0, unsent: 0, unreplied: 0 };
type Held = Omit<EnquiriesAnswer, 'next'> & { next: string | null; key: string };

export function useEnquiries(
  who: EnquiriesWho,
  { filter, form, q }: { filter: EnquiryFilter; form: string; q: string },
): EnquiriesList {
  const [held, setHeld] = useState<Held | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [paging, setPaging] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [again, setAgain] = useState(0);
  const key = JSON.stringify([who.siteId, filter, form, q.trim()]);
  const last = useRef({ q });
  const ticket = useRef(0);

  useEffect(() => {
    const ctl = new AbortController();
    const typed = last.current.q !== q;
    last.current = { q };
    const mine = ++ticket.current;
    const timer = setTimeout(
      () => {
        enquiriesApi.list(who, { filter, form, q }, ctl.signal).then(
          (answer) => {
            if (ctl.signal.aborted || mine !== ticket.current) return;
            setHeld({ ...answer, key });
            setFailedKey(null);
            setPaging('idle');
          },
          () => {
            if (!ctl.signal.aborted && mine === ticket.current) setFailedKey(key);
          },
        );
      },
      typed ? SEARCH_WAIT_MS : 0,
    );
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [who, filter, form, q, key, again]);

  const reload = useCallback(() => {
    setFailedKey(null);
    setAgain((n) => n + 1);
  }, []);
  // New ones come while the tab is away.
  useEffect(() => {
    const back = () => {
      if (document.visibilityState === 'visible') setAgain((n) => n + 1);
    };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);

  const before = held?.key === key ? held.next : null;
  const next = useCallback(() => {
    if (!before) return;
    setPaging('busy');
    const mine = ticket.current;
    enquiriesApi.list(who, { filter, form, q, before }).then(
      (page) => {
        if (mine !== ticket.current) return;
        setHeld((was) => {
          if (!was || was.key !== key) return was;
          const known = new Set(was.rows.map((r) => r.id));
          return {
            ...was,
            next: page.next,
            rows: [...was.rows, ...page.rows.filter((r) => !known.has(r.id))],
          };
        });
        setPaging('idle');
      },
      () => mine === ticket.current && setPaging('failed'),
    );
  }, [who, filter, form, q, before, key]);

  const put = useCallback(
    (row: EnquiryRow) =>
      setHeld((was) => was && { ...was, rows: was.rows.map((r) => (r.id === row.id ? row : r)) }),
    [],
  );
  const drop = useCallback(
    (id: string) => setHeld((was) => was && { ...was, rows: was.rows.filter((r) => r.id !== id) }),
    [],
  );
  return useMemo(() => {
    const fits = held?.key === key;
    return {
      status: fits ? 'ready' : failedKey === key ? 'failed' : 'loading',
      // The last answer stays while the next is on its way, so typing never empties the list.
      rows: held?.rows ?? [],
      counts: held?.counts ?? NO_COUNTS,
      forms: held?.forms ?? [],
      more: fits && held.next !== null,
      fetching: paging === 'busy',
      moreFailed: paging === 'failed',
      next,
      reload,
      put,
      drop,
    } satisfies EnquiriesList;
  }, [held, key, failedKey, paging, next, reload, put, drop]);
}
