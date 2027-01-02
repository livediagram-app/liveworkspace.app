'use client';

// What a catchup is written in: how they are, its topics, and something from it kept as performance.
import {
  RECORD_LIMITS,
  SENTIMENTS,
  type Catchup,
  type NotePart,
  type Sentiment,
} from '@livemanage/people';
import { SwitchRow } from '@liveworkspace/ui';
import { useId, useState } from 'react';
import { track } from '@/lib/telemetry';
import { Face, FEELINGS, GlyphButton, LINE_FIELD, Press } from './bits';
import { firstName, usePersonPage } from './context';
import { FieldError, told, useProblems } from './field-errors';
import { GoodOrBad } from './GoodOrBad';
import * as Icon from './icons';
import { WriteWithAi } from './WriteWithAi';

export const newTopic = (): NotePart => ({
  id: crypto.randomUUID(),
  heading: '',
  text: '',
  shared: false,
});

export function Feelings({
  value,
  onPick,
}: {
  value: Sentiment | null;
  onPick: (value: Sentiment | null) => void;
}) {
  const { person } = usePersonPage();
  const id = useId();
  return (
    <div className="flex flex-col gap-2.5">
      <h3 id={id} className="text-sm font-semibold text-ink">
        {`How Is ${firstName(person.name)} Doing?`}
      </h3>
      <div role="group" aria-labelledby={id} className="grid grid-cols-5 gap-2">
        {SENTIMENTS.map((sentiment) => {
          const on = value === sentiment;
          return (
            <button
              key={sentiment}
              type="button"
              aria-pressed={on}
              onClick={() => onPick(on ? null : sentiment)}
              className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold text-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-own-ink max-sm:flex-col max-sm:gap-1 max-sm:py-2 ${on ? 'bg-own-tint shadow-[inset_0_0_0_2px_var(--own-ink)]' : 'bg-card shadow-[inset_0_0_0_1px_var(--edge)] hover:bg-inner'}`}
            >
              <Face sentiment={sentiment} labelled />
              {FEELINGS[sentiment].word}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Topic({
  part,
  about,
  room,
  onChange,
  onRemove,
}: {
  part: NotePart;
  /** What else the catchup says, for AI writing in this part. */
  about: readonly (string | false | null)[];
  /** How many more characters fit in the catchup, this topic's own among them. */
  room: number;
  /** Only what changed: AI answers later, when the rest of the topic may have moved on. */
  onChange: (next: Partial<NotePart>) => void;
  onRemove: (() => void) | null;
}) {
  const name = part.heading.trim() || 'this topic';
  return (
    <div
      className={`rounded-[14px] border p-1.5 focus-within:border-own-edge ${part.shared ? 'border-own-edge' : 'border-edge'}`}
    >
      <div className="flex items-start">
        <input
          aria-label="Topic"
          placeholder="Topic"
          value={part.heading}
          maxLength={RECORD_LIMITS.title}
          onChange={(e) => onChange({ heading: e.target.value })}
          className="h-10 min-w-0 flex-1 bg-transparent px-2.5 text-[15px] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-muted max-sm:text-base"
        />
        {onRemove ? (
          <GlyphButton label={`Remove ${name}`} className="!size-10" onClick={onRemove}>
            <Icon.Close size={16} />
          </GlyphButton>
        ) : null}
      </div>
      <WriteWithAi
        field="topic"
        name={part.heading.trim() || 'Notes'}
        text={part.text}
        about={[...about, part.heading.trim() && `Topic: ${part.heading}`]}
        onText={(text) => onChange({ text: text.slice(0, room) })}
      >
        <textarea
          aria-label={`Notes on ${name}`}
          placeholder="What was said"
          maxLength={room}
          value={part.text}
          onChange={(e) => onChange({ text: e.target.value })}
          className="field-sizing-content block min-h-16 w-full resize-none bg-transparent pr-12 pb-2 pl-2.5 text-[15px] leading-relaxed text-body outline-none placeholder:text-muted max-sm:text-base"
        />
      </WriteWithAi>
      <SwitchRow
        checked={part.shared}
        onChange={(shared) => onChange({ shared })}
        className="w-full rounded-lg px-2.5 py-2 text-[13px] text-body hover:bg-inner"
      >
        Share in Summary
      </SwitchRow>
    </div>
  );
}

/** Something from this catchup kept as a performance entry of its own. */
export function SaveAsPerformance({
  record,
  ensureId,
}: {
  record: Catchup;
  ensureId: () => Promise<string | null>;
}) {
  const { change } = usePersonPage();
  const [title, setTitle] = useState('');
  const [good, setGood] = useState(true);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const id = useId();
  const problems = useProblems({ title: !title.trim() && 'Say what was done.' });
  if (!open)
    return (
      <Press look="text" className="self-start" onClick={() => setOpen(true)}>
        <Icon.Trend />
        Save as Performance
      </Press>
    );
  const save = async () => {
    if (busy || problems.stop()) return;
    setBusy(true);
    const catchup = await ensureId();
    const saved =
      catchup &&
      (await change('POST', 'records', {
        record: {
          kind: 'performance',
          date: record.date,
          title: title.trim(),
          good,
          text: '',
          themes: [],
          catchup,
        },
      }));
    setBusy(false);
    if (!saved) return;
    track('Record', 'Created', 'Performance');
    setOpen(false);
    setTitle('');
  };
  return (
    <form
      ref={problems.root}
      data-field=""
      noValidate
      className="flex flex-wrap items-center gap-2 rounded-xl bg-blue p-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <GoodOrBad good={good} onChange={setGood} />
      <div className="flex min-w-52 flex-1 flex-col gap-2">
        <input
          aria-label="Performance"
          placeholder="What was done"
          value={title}
          maxLength={RECORD_LIMITS.title}
          autoFocus
          onChange={(e) => setTitle(e.target.value)}
          {...told(id, problems.of('title'))}
          className={LINE_FIELD}
        />
        <FieldError id={id}>{problems.of('title')}</FieldError>
      </div>
      <Press look="plain" onClick={() => setOpen(false)}>
        Cancel
      </Press>
      <Press look="own" type="submit" className="!min-h-11" disabled={busy}>
        Save
      </Press>
    </form>
  );
}
