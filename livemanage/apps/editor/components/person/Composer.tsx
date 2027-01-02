'use client';

import { RECORD_LIMITS, type RecordKind } from '@livemanage/people';
import { isComposingKey, Spinner } from '@liveworkspace/ui';
import { useState } from 'react';
import { track } from '@/lib/telemetry';
import { Card, Press, tintClass, Whose } from './bits';
import { firstName, useCan, usePersonPage, type Over } from './context';
import * as Icon from './icons';
import { KINDS } from './kinds';
import { PhoneBar } from './PhoneBar';

/** A journey and an action of its own are each added from their own tab. */
type Added = Exclude<RecordKind, 'journey' | 'action'>;
const newRecord = (kind: Added): Over =>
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

/** The phone's: the main one in words, the others as icons. */
export function ComposerBar() {
  const { open } = usePersonPage();
  const [first, ...rest] = useKinds();
  if (!first) return null;
  return (
    <PhoneBar small={{ icon: <Icon.Plus size={18} />, word: 'Add', width: 88 }}>
      <Press
        look="own"
        // At 320px they all still fit side by side: first the icons beside it narrow, then its own goes.
        className="h-12 min-w-0 flex-1 max-[419px]:!gap-1.5 max-[419px]:!px-2 max-[374px]:!text-sm max-[374px]:[&>svg]:hidden"
        onClick={() => open(newRecord(first))}
      >
        {KINDS[first].icon(18)}
        {first === 'catchup' ? 'Log Catchup' : 'Add Comment'}
      </Press>
      {rest.map((kind) => (
        <button
          key={kind}
          type="button"
          aria-label={`Add ${KINDS[kind].word}`}
          onClick={() => open(newRecord(kind))}
          className={`flex h-12 w-12 max-[419px]:w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-[filter] hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-own-ink active:brightness-90 dark:hover:brightness-110 ${tintClass(KINDS[kind].tint)}`}
        >
          {KINDS[kind].icon(20)}
        </button>
      ))}
    </PhoneBar>
  );
}
