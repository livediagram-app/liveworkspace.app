'use client';

import type { RecordKind } from '@livepeople/people';
import type { ReactNode } from 'react';
import { Card, Press, tintClass, Whose, type Tint } from './bits';
import { firstName, useCan, usePersonPage, type Over } from './context';
import * as Icon from './icons';

export const KINDS: Readonly<
  Record<RecordKind, { word: string; tint: Tint; icon: (size: number) => ReactNode }>
> = {
  catchup: { word: 'Catchup', tint: 'own', icon: (size) => <Icon.Catchup size={size} /> },
  performance: { word: 'Performance', tint: 'blue', icon: (size) => <Icon.Award size={size} /> },
  meeting: { word: 'Meeting', tint: 'teal', icon: (size) => <Icon.Meeting size={size} /> },
  comment: { word: 'Comment', tint: 'slate', icon: (size) => <Icon.Comment size={size} /> },
};

export const newRecord = (kind: RecordKind): Over =>
  kind === 'catchup' ? { kind: 'catchup', id: null } : { kind: 'record', record: kind, id: null };

function useKinds() {
  const can = useCan();
  return (Object.keys(KINDS) as RecordKind[]).filter((kind) =>
    can(kind === 'comment' ? 'comment' : 'edit'),
  );
}

export function Composer() {
  const { person, as, open } = usePersonPage();
  const kinds = useKinds();
  if (kinds.length === 0) return null;
  return (
    <Card className="flex flex-wrap items-center gap-3.5 !p-3.5" aria-label="Add a record">
      <div className="flex min-w-[220px] flex-1 items-center gap-3">
        <span aria-hidden>
          <Whose name={as.who.name || 'You'} theirs={false} size={36} />
        </span>
        <p className="truncate text-[15px] text-muted">
          {`What happened with ${firstName(person.name)}?`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {kinds.map((kind) => (
          <button
            key={kind}
            type="button"
            onClick={() => open(newRecord(kind))}
            className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-[11px] px-3.5 text-sm font-semibold transition-[filter] hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-own-ink dark:hover:brightness-110 ${tintClass(KINDS[kind].tint)}`}
          >
            {KINDS[kind].icon(18)}
            <span className="text-ink">{KINDS[kind].word}</span>
          </button>
        ))}
      </div>
    </Card>
  );
}

/** The phone's: the main one in words, the others as icons, floating over the records. */
export function ComposerBar() {
  const { open } = usePersonPage();
  const [first, ...rest] = useKinds();
  if (!first) return null;
  return (
    <div className="pointer-events-none sticky bottom-0 z-10 px-4 pt-2 pb-3">
      <div className="pointer-events-auto flex gap-2 rounded-[18px] border border-edge bg-card p-2 shadow-[0_10px_30px_rgb(15_35_70/0.22)]">
        <Press look="own" className="flex-1" onClick={() => open(newRecord(first))}>
          {KINDS[first].icon(18)}
          {first === 'catchup' ? 'Log Catchup' : 'Add Comment'}
        </Press>
        {rest.map((kind) => (
          <button
            key={kind}
            type="button"
            aria-label={`Add ${KINDS[kind].word}`}
            onClick={() => open(newRecord(kind))}
            className={`flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-xl ${tintClass(KINDS[kind].tint)}`}
          >
            {KINDS[kind].icon(20)}
          </button>
        ))}
      </div>
    </div>
  );
}
