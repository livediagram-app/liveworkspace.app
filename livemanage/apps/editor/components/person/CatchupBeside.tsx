'use client';

// What stands beside a catchup while it is written: what to bring, last time, and what it added elsewhere.
import { bringUp } from '@livemanage/people';
import { useId, useState } from 'react';
import { useToast } from '@/hooks/ui/useToast';
import { longDay, plural } from '@/lib/person/dates';
import { finished, gistOf, openActions } from '@/lib/person/reading';
import { ActionRows } from './ActionRows';
import { Card, CardTitle, Face, GlyphButton, IconBox, LINE_FIELD, Press, Quiet } from './bits';
import { usePersonPage } from './context';
import { FieldError, told, useProblems } from './field-errors';
import * as Icon from './icons';
import { Reminders } from './NextCatchup';

export function PerformanceStrips({ id }: { id: string | null }) {
  const { person } = usePersonPage();
  return person.records.map(({ id: key, record }) =>
    record.kind === 'performance' && id && record.catchup === id ? (
      <p
        key={key}
        className="flex items-start gap-3 rounded-xl bg-blue px-4 py-3 text-sm font-medium wrap-anywhere text-blue-ink"
      >
        <Icon.Trend className="mt-px shrink-0" />
        {`Saved as ${record.good ? 'Good' : 'Bad'} Performance: ${record.title}`}
      </p>
    ) : null,
  );
}

/** Reminders, the last catchup and what is still open from before. */
export function Beside({
  id,
  ensureId,
  folded,
}: {
  id: string | null;
  /** Saves the catchup first where it has no id yet, for a reminder to name. */
  ensureId: () => Promise<string | null>;
  folded: boolean;
}) {
  const { person } = usePersonPage();
  const waiting = bringUp(person.reminders, id);
  const last = finished(person).find((row) => row.id !== id);
  const still = openActions(person).filter((row) => row.recordId !== id);
  if (waiting.length === 0 && !last && still.length === 0) return null;
  const lastTime = last ? (
    <>
      <div className="flex items-center gap-3">
        {last.record.sentiment ? <Face sentiment={last.record.sentiment} size={34} /> : null}
        <div>
          <CardTitle>Last Time</CardTitle>
          <p className="text-[13px] text-muted">{longDay(last.record.date)}</p>
        </div>
      </div>
      {gistOf(last.record) ? <Quiet className="wrap-anywhere">{gistOf(last.record)}</Quiet> : null}
    </>
  ) : null;
  const stillOpen =
    still.length > 0 ? (
      <div className={`flex flex-col gap-3 ${last ? 'border-t border-edge pt-3.5' : ''}`}>
        <h3 className="text-[13px] font-semibold text-muted">Still Open</h3>
        <ActionRows rows={still.slice(0, 6)} />
      </div>
    ) : null;
  if (folded)
    return (
      <Card className="!p-0">
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
            {last?.record.sentiment ? (
              <Face sentiment={last.record.sentiment} size={30} />
            ) : (
              <IconBox tint="okay">
                <Icon.Reminder />
              </IconBox>
            )}
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-ink">
                Last Time and Reminders
              </span>
              <span className="block text-[13px] text-muted">
                {`${plural(waiting.length, 'reminder')}, ${plural(still.length, 'action')} still open`}
              </span>
            </span>
            <span className="text-muted transition-transform group-open:rotate-90">
              <Icon.Forward />
            </span>
          </summary>
          <div className="flex flex-col gap-4 px-4 pb-4">
            <Reminders catchupId={id} ensureId={ensureId} />
            {lastTime}
            {stillOpen}
          </div>
        </details>
      </Card>
    );
  return (
    <aside className="flex w-[312px] shrink-0 flex-col gap-4 max-[900px]:w-full">
      {waiting.length > 0 ? (
        <Card className="flex flex-col gap-4 !p-[18px]">
          <CardTitle>Reminders</CardTitle>
          <Reminders catchupId={id} ensureId={ensureId} />
        </Card>
      ) : null}
      {lastTime || stillOpen ? (
        <Card className="flex flex-col gap-3.5 !p-[18px]">
          {lastTime}
          {stillOpen}
        </Card>
      ) : null}
    </aside>
  );
}

export function ReminderForNext({ ensureId }: { ensureId: () => Promise<string | null> }) {
  const { change } = usePersonPage();
  const toast = useToast();
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();
  const problems = useProblems({ text: !text?.trim() && 'Say what to bring up.' });
  const add = async (words: string) => {
    if (busy || problems.stop()) return;
    setBusy(true);
    const after = await ensureId();
    const added =
      after && (await change('POST', 'reminders', { text: words, doneOn: null, after }));
    setBusy(false);
    if (!added) return;
    setText(null);
    toast.success('It will come up next time');
  };
  if (text === null)
    return (
      <Press look="text" className="!text-ink" onClick={() => setText('')}>
        <Icon.Reminder className="text-okay-ink" />
        Add a reminder for next time
      </Press>
    );
  return (
    <form
      ref={problems.root}
      data-field=""
      noValidate
      className="flex min-w-64 flex-1 items-start gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void add(text.trim());
      }}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <input
          aria-label="Reminder for next time"
          placeholder="Ask how it went"
          value={text}
          maxLength={500}
          autoFocus
          onChange={(e) => setText(e.target.value)}
          {...told(id, problems.of('text'))}
          className={LINE_FIELD}
        />
        <FieldError id={id}>{problems.of('text')}</FieldError>
      </div>
      <Press look="plain" type="submit" disabled={busy}>
        Add
      </Press>
      <GlyphButton label="Cancel Reminder" onClick={() => setText(null)}>
        <Icon.Close size={16} />
      </GlyphButton>
    </form>
  );
}
