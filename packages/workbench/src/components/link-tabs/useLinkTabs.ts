'use client';

// Add as a connected tab in a Send to picker (liveworkspace/docs/specs/004-index/connected-tabs.md "Linked from a Send
// to"): how the source and the picked destination stand (one read per destination, aborted when another is picked; for
// a destination still to be made, a read of the source alone), the switch and Both ways (each as the person last left
// them for this kind of destination, Work Tracker 1677), and `finish`, which the picker calls once its send succeeded:
// the index gives the source its tab, and the destination one back when Both ways is on, and a link that leaves a file
// without the tab it asked for says so. A failed link never undoes the send.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { IndexClient, LinkedTabsMade } from '@liveworkspace/index-client';
import { workbench } from '../../bindings';
import { useToast } from '../../hooks/ui/useToast';
import { indexClient } from '../../lib/index-client';
import {
  LINK_FAILED_WORDS,
  bothWaysOffered,
  linkTabsView,
  linkedTabsNotice,
  type LinkTabsNames,
  type LinkTabsState,
  type LinkTabsView,
} from './link-tabs-words';
import {
  LINK_TABS_FIRST,
  recallLinkTabs,
  rememberLinkTabs,
  type LinkTabsChoice,
  type LinkTabsDestination,
} from './link-tabs-memory';

// The source alone is read where the client offers it (every real client; a test's may not).
type Client = Pick<IndexClient, 'linkedTabs' | 'linkTabs'> &
  Partial<Pick<IndexClient, 'linkedTabsSource'>>;

export type LinkTabs = {
  state: LinkTabsState;
  view: LinkTabsView;
  on: boolean;
  setOn: (on: boolean) => void;
  // Both ways: the destination gets a tab back. Always on where the picker offers no choice.
  both: boolean;
  setBoth: (both: boolean) => void;
  // Whether Both ways shows as its own switch now: offered by the picker, the first switch on, and each file's tabs
  // the person's to change as far as is known.
  bothShown: boolean;
  // The destination is the source itself (a tab sent into its own file): nothing to offer, and the row is not shown.
  hidden: boolean;
  // Whether a send now would link: the switch on, and something to add.
  asks: boolean;
  // After the send: link the source with `destinationId` (the one made, for a new file), as the switches say.
  finish: (destinationId: string, names: LinkTabsNames) => Promise<LinkedTabsMade | null>;
};

const NEW: LinkTabsState = { kind: 'new' };
const LOADING: LinkTabsState = { kind: 'loading' };

export function useLinkTabs({
  sourceId,
  targetId,
  client = indexClient,
  remember,
  offerBoth = true,
  enabled = true,
}: {
  sourceId: string;
  // The destination picked; null while it is still to be made.
  targetId: string | null;
  client?: Client;
  // The kind of destination whose last choice the switches start from and are kept as; none remembers nothing.
  remember?: LinkTabsDestination;
  // False where the switch is itself the tab back (View As Diagram, whose source gets its tab regardless): no Both
  // ways, linked both ways.
  offerBoth?: boolean;
  // False where the picker shows no option (words that are not a file): nothing is read.
  enabled?: boolean;
}): LinkTabs {
  const toast = useToast();
  const [choice, setChoice] = useState<LinkTabsChoice>(() =>
    remember ? recallLinkTabs(remember) : LINK_TABS_FIRST,
  );
  // The first switch pressed since the picker opened: the person's word then beats the One way default.
  const [touched, setTouched] = useState(false);
  const [answer, setAnswer] = useState<{ target: string; state: LinkTabsState } | null>(null);
  const [alone, setAlone] = useState<{ source: string; state: LinkTabsState } | null>(null);

  const hidden = targetId === sourceId;
  useEffect(() => {
    if (!targetId || targetId === sourceId) return;
    const abort = new AbortController();
    client
      .linkedTabs(sourceId, targetId, { signal: abort.signal })
      .then(({ source, target }) =>
        setAnswer({ target: targetId, state: { kind: 'ready', source, target } }),
      )
      .catch(() => {
        if (!abort.signal.aborted) setAnswer({ target: targetId, state: { kind: 'failed' } });
      });
    return () => abort.abort();
  }, [client, sourceId, targetId]);

  // A destination still to be made is the person's own: only the source's side is a question.
  useEffect(() => {
    if (!enabled || targetId || !client.linkedTabsSource) return;
    const abort = new AbortController();
    client
      .linkedTabsSource(sourceId, { signal: abort.signal })
      .then(({ source }) =>
        setAlone({ source: sourceId, state: { kind: 'ready', source, target: 'can' } }),
      )
      // Unread, it is offered all the same, and the index decides.
      .catch(() => undefined);
    return () => abort.abort();
  }, [client, sourceId, targetId, enabled]);

  const state = !targetId
    ? alone?.source === sourceId
      ? alone.state
      : NEW
    : answer?.target === targetId
      ? answer.state
      : LOADING;
  const view = linkTabsView(state);
  // One way with only the destination the person's to change (a Viewer of the source): off until they turn it on.
  const onlyBack = state.kind === 'ready' && state.source === 'cannot';
  const on = touched ? choice.on : choice.on && !onlyBack;
  const both = offerBoth ? choice.both : true;
  const bothChoice = offerBoth && bothWaysOffered(state);
  const asks = on && !hidden && view === 'offer';
  const oneWay = bothChoice && !both;
  const bothShown = bothChoice && asks;

  const keep = (next: LinkTabsChoice) => {
    setChoice(next);
    if (remember) rememberLinkTabs(remember, next);
  };
  const setOn = (next: boolean) => {
    setTouched(true);
    keep({ ...choice, on: next });
  };
  const setBoth = (next: boolean) => keep({ ...choice, both: next });

  // Read when the send lands, not when it began: the dialog may be gone by then.
  const latest = useRef({ asks, oneWay, client, toast });
  useEffect(() => {
    latest.current = { asks, oneWay, client, toast };
  });

  const finish = useCallback(
    async (destinationId: string, names: LinkTabsNames) => {
      const now = latest.current;
      if (!now.asks || destinationId === sourceId) return null;
      try {
        const made = now.oneWay
          ? await now.client.linkTabs(sourceId, destinationId, { oneWay: true })
          : await now.client.linkTabs(sourceId, destinationId);
        const tabs = [made.source, made.target].filter((o) => o === 'made').length;
        // Nothing made (both there already): nothing counted.
        const counted = tabs === 0 ? null : tabs === 2 ? 'ConnectedBoth' : 'Connected';
        if (counted) workbench.track('Tab', 'Added', counted);
        const notice = linkedTabsNotice(made, names);
        if (notice) now.toast[notice.tone](notice.message);
        return made;
      } catch {
        now.toast.warning(LINK_FAILED_WORDS);
        return null;
      }
    },
    [sourceId],
  );

  return { state, view, on, setOn, both, setBoth, bothShown, hidden, asks, finish };
}
