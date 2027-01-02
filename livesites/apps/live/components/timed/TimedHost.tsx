'use client';
// Where the timed changes' windows live in the editor (docs/specs/040-publishing/timed-changes.md): mounted once beside
// the Publish panel's host, it draws whichever is open, each loaded as it first opens, asks about covered words before
// a publish, and says once that new words wait for a yes, in the bell.
import { useEffect, useRef } from 'react';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { useToast } from '@liveworkspace/workbench/hooks/ui/useToast';
import {
  askCovered,
  openPublish,
  setCoveredReader,
  startPublish,
  usePublishState,
} from '../publish/publish-store';
import { useShortcutRules } from '../shortcuts/use-shortcut-rules';
import { useSite } from '../site/useSite';
import { coveredEdits } from './covered';
import { closeTimed, useTimedOpen } from './timed-store';

const TimedWindow = lazyPanel('TimedWindow', () =>
  import('./TimedWindow').then((m) => m.TimedWindow),
);
const NoticeCard = lazyPanel('NoticeCard', () => import('./NoticeCard').then((m) => m.NoticeCard));
const CoveredDialog = lazyPanel('CoveredDialog', () =>
  import('./CoveredDialog').then((m) => m.CoveredDialog),
);

export function TimedHost() {
  const open = useTimedOpen();
  const { site } = useSite();
  const shortcut = useShortcutRules();
  const timed = usePublishState((s) => s.status?.timed);
  const covering = usePublishState((s) => s.covering);
  // Read as a publish is pressed, from the page as it then is.
  useEffect(() => setCoveredReader(() => (timed ? coveredEdits(site, timed) : [])), [site, timed]);
  useEffect(() => () => closeTimed(), []);
  useAsksSaid();
  const change = open?.kind === 'card' ? timed?.find((c) => c.rule === open.rule) : undefined;
  return (
    <>
      {open?.kind === 'form' && site && shortcut?.status === 'ready' ? (
        <TimedWindow
          key={open.rule ?? open.name ?? open.form}
          kind={open.form}
          site={site}
          shortcut={shortcut}
          ruleId={open.rule}
          start={open.start}
          name={open.name}
          newHours={open.hours}
          onClose={closeTimed}
        />
      ) : null}
      {change ? <NoticeCard change={change} shortcut={shortcut} onClose={closeTimed} /> : null}
      {covering ? (
        <CoveredDialog
          parts={covering.parts}
          onClose={() => askCovered(null)}
          onPublish={(mine) => void startPublish(covering.name, { mine })}
        />
      ) : null}
    </>
  );
}

/** New words waiting for a yes, said once each while the editor is open, and kept in the bell. */
function useAsksSaid(): void {
  const toast = useToast();
  const asks = usePublishState((s) => s.status?.asks);
  const said = useRef(new Set<string>());
  useEffect(() => {
    for (const ask of asks ?? []) {
      if (ask.state !== 'waiting' || said.current.has(ask.id)) continue;
      said.current.add(ask.id);
      toast.info('Check new words before visitors see them', {
        action: { label: 'Review', onSelect: openPublish },
      });
    }
  }, [asks, toast]);
}
