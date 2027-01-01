'use client';

import { RECORD_LIMITS, type RecordKind } from '@livepeople/people';
import { isComposingKey, Spinner } from '@liveworkspace/ui';
import { useState, type ReactNode } from 'react';
import { track } from '@/lib/telemetry';
import { Card, Press, tintClass, Whose, type Tint } from './bits';
import { firstName, useCan, usePersonPage, type Over } from './context';
import * as Icon from './icons';

export const KINDS: Readonly<
  Record<RecordKind, { word: string; tint: Tint; icon: (size: number) => ReactNode }>
> = {
  catchup: { word: 'Catchup', tint: 'own', icon: (size) => <Icon.Catchup size={size} /> },
  performance: { word: 'Performance', tint: 'blue', icon: (size) => <Icon.Award size={size} /> },
  meeting: { word: 'Meeting', tint: 'teal', icon: (size) => <Icon.Meeting size={size} /> },
  journey: { word: 'Journey', tint: 'own', icon: (size) => <Icon.Journey size={size} /> },
  action: { word: 'Action', tint: 'blue', icon: (size) => <Icon.Actions size={size} /> },
  comment: { word: 'Comment', tint: 'slate', icon: (size) => <Icon.Comment size={size} /> },
};

/** A journey and an action of its own are each added from their own tab. */
type Added = Exclude<RecordKind, 'journey' | 'action'>;
export const newRecord = (kind: Added): Over =>
  kind === 'catchup' ? { kind: 'catchup', id: null } : { kind: 'record', record: kind, id: null };

function useKinds() {
  const can = useCan();
  return (Object.keys(KINDS) as RecordKind[]).filter(
    (kind): kind is Added =>
      kind !== 'journey' && kind !== 'action' && can(kind === 'comment' ? 'comment' : 'edit'),
  );
}

/** Written in place, it is a comment on today. The others open a form of their own. */
export function Composer() {
  const { person, as, today, open, change } = usePersonPage();
  const kinds = useKinds();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  if (kinds.length === 0) return null;
  const words = text.trim();
  const post = async () => {
    if (!words || busy) return;
    setBusy(true);
    const saved = await change('POST', 'records', {
      record: { kind: 'comment', date: today, text: words },
    });
    setBusy(false);
    // What was typed stays when it wasn't saved.
    if (!saved) return;
    track('Record', 'Created', 'Comment');
    setText('');
  };
  return (
    <Card className="flex flex-wrap items-center gap-3.5 !p-3.5" aria-label="Add a record">
      <div className="flex min-w-[220px] flex-1 items-center gap-3">
        <span aria-hidden>
          <Whose name={as.who.name || 'You'} theirs={false} size={36} />
        </span>
        <textarea
          rows={1}
          aria-label={`What happened with ${firstName(person.name)}? Adds a comment for today`}
          placeholder={`What happened with ${firstName(person.name)}?`}
          value={text}
          maxLength={RECORD_LIMITS.text}
          readOnly={busy}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !isComposingKey(e.nativeEvent)) {
              e.preventDefault();
              void post();
            }
          }}
          className="field-sizing-content max-h-60 min-h-11 min-w-0 flex-1 resize-none rounded-[11px] bg-transparent px-2.5 py-2.5 text-[15px] leading-6 text-ink outline-none placeholder:text-muted hover:bg-inner focus-visible:bg-inner focus-visible:outline-2 focus-visible:outline-own-ink"
        />
      </div>
      {words ? (
        <div className="flex items-center gap-2">
          <Press look="plain" disabled={busy} onClick={() => setText('')}>
            Cancel
          </Press>
          <Press look="own" disabled={busy} onClick={() => void post()}>
            {busy ? <Spinner /> : KINDS.comment.icon(18)}
            Post Comment
          </Press>
        </div>
      ) : null}
      <div className={words ? 'hidden' : 'flex flex-wrap gap-2'}>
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
