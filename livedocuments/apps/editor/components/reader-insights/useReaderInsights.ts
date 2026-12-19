'use client';

// The panel's read and its switch (docs/specs/012-collaboration/reader-insights.md "The tool"): read when the panel
// opens and again when the range or the tab changes; the switch flips at once and goes back if the api refuses.
import { useCallback, useEffect, useState } from 'react';
import type { ReaderInsightsResponse, ReaderRange } from '@livedocuments/api-schema';
import { apiReaderInsights, apiSetReaderInsights, type ReaderWho } from '@/lib/api/reader-insights';
import { useToast } from '@/hooks/ui/useToast';

export type ReaderInsightsLoad =
  { status: 'loading' } | { status: 'failed' } | { status: 'ready'; data: ReaderInsightsResponse };

export function useReaderInsights(
  who: ReaderWho,
  documentId: string,
  /** Null: the plan's first range, which the answer names. */
  range: ReaderRange | null,
  tabId: string | null,
) {
  const toast = useToast();
  const [attempt, setAttempt] = useState(0);
  const key = `${documentId}\u0000${range ?? ''}\u0000${tabId ?? ''}\u0000${attempt}`;
  // The last answer and the read it answered. A new range or tab keeps the last numbers up while it reads; a retry
  // after a failure shows the skeleton.
  const [result, setResult] = useState<{ key: string; load: ReaderInsightsLoad } | null>(null);
  useEffect(() => {
    let live = true;
    apiReaderInsights(who, documentId, range, tabId).then(
      (data) => live && setResult({ key, load: { status: 'ready', data } }),
      () => live && setResult({ key, load: { status: 'failed' } }),
    );
    return () => {
      live = false;
    };
  }, [who, documentId, range, tabId, key]);
  const load: ReaderInsightsLoad =
    result && (result.key === key || result.load.status === 'ready')
      ? result.load
      : { status: 'loading' };

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const setOn = useCallback(
    (on: boolean) => {
      const flip = (to: boolean) =>
        setResult((was) =>
          was && was.load.status === 'ready'
            ? { ...was, load: { status: 'ready', data: { ...was.load.data, on: to } } }
            : was,
        );
      flip(on);
      apiSetReaderInsights(who, documentId, on).catch(() => {
        flip(!on);
        toast.error(
          on ? 'Reader Insights couldn’t be turned on.' : 'Reader Insights couldn’t be turned off.',
        );
      });
    },
    [who, documentId, toast],
  );

  return { load, retry, setOn };
}
