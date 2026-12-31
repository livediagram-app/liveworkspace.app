'use client';

// One catchup: written, finished, or read back. What to bring to it stays beside it the whole time.
import {
  bringUp,
  SENTIMENTS,
  type Action,
  type Catchup,
  type NotePart,
  type Sentiment,
} from '@livepeople/people';
import { DateInput, isComposingKey, SwitchRow } from '@liveworkspace/ui';
import { useId, useState } from 'react';
import { fullDay, longDay, plural } from '@/lib/person/dates';
import { finished, gistOf, openActions } from '@/lib/person/reading';
import { useSavedRecord } from '@/lib/person/useSavedRecord';
import { track } from '@/lib/telemetry';
import { useToast } from '@/hooks/ui/useToast';
import { ActionRows, useWhose } from './ActionRows';
import {
  Card,
  CardTitle,
  Face,
  FEELINGS,
  GlyphButton,
  IconBox,
  LINE_FIELD,
  Pill,
  Press,
  Quiet,
  TickBox,
  tintClass,
} from './bits';
import { firstName, useCan, usePersonPage } from './context';
import { Drawer } from './Drawer';
import * as Icon from './icons';
import { Reminders } from './NextCatchup';
import { SaveNote, SaveWords, useSafeClose } from './SaveNote';
import { ThemeField } from './ThemeField';
import { useBand } from './useBand';

const newPart = (): NotePart => ({
  id: crypto.randomUUID(),
  heading: '',
  text: '',
  shared: false,
});

const tidy = (record: Catchup): Catchup => ({
  ...record,
  parts: record.parts.filter((p) => p.heading.trim() || p.text.trim()),
  actions: record.actions.filter((a) => a.text.trim()),
});

const timeNow = () => new Date().toTimeString().slice(0, 5);

const Label = ({ children }: { children: string }) => (
  <h3 className="text-sm font-semibold text-ink">{children}</h3>
);

function Feelings({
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

function Part({
  part,
  onChange,
  onRemove,
}: {
  part: NotePart;
  onChange: (part: NotePart) => void;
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
          maxLength={200}
          onChange={(e) => onChange({ ...part, heading: e.target.value })}
          className="h-10 min-w-0 flex-1 bg-transparent px-2.5 text-[15px] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-muted max-sm:text-base"
        />
        {onRemove ? (
          <GlyphButton label={`Remove ${name}`} className="!size-10" onClick={onRemove}>
            <Icon.Close size={16} />
          </GlyphButton>
        ) : null}
      </div>
      <textarea
        aria-label={`Notes on ${name}`}
        placeholder="What was said"
        value={part.text}
        onChange={(e) => onChange({ ...part, text: e.target.value })}
        className="field-sizing-content block min-h-16 w-full resize-none bg-transparent px-2.5 pb-2 text-[15px] leading-relaxed text-body outline-none placeholder:text-muted max-sm:text-base"
      />
      <SwitchRow
        checked={part.shared}
        onChange={(shared) => onChange({ ...part, shared })}
        className="w-full rounded-lg px-2.5 py-2 text-[13px] text-body hover:bg-inner"
      >
        Share in Summary
      </SwitchRow>
    </div>
  );
}

function ActionLine({
  action,
  onChange,
  onRemove,
  autoFocus,
  onEnter,
}: {
  action: Action;
  onChange: (action: Action) => void;
  onRemove: () => void;
  autoFocus: boolean;
  onEnter: () => void;
}) {
  const { person, as, members, today } = usePersonPage();
  const whose = useWhose();
  const name = action.text.trim() || 'this action';
  const people = [
    { id: '', name: person.name },
    { id: as.who.id, name: `${as.who.name || 'You'} (you)` },
    ...members.filter((m) => m.userId !== as.who.id).map((m) => ({ id: m.userId, name: m.name })),
  ];
  if (action.assignee && !people.some((p) => p.id === action.assignee))
    people.push({ id: action.assignee, name: whose(action.assignee).name });
  return (
    <li className="flex items-start gap-3">
      <span className="pt-2.5">
        <TickBox
          done={action.doneOn !== null}
          label={`${action.doneOn ? 'Reopen' : 'Finish'} ${name}`}
          onClick={() => {
            track('Action', 'Changed', action.doneOn ? 'Reopened' : 'Finished');
            onChange({ ...action, doneOn: action.doneOn ? null : today });
          }}
        />
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap gap-2">
        <input
          aria-label="Action"
          placeholder="What will be done"
          value={action.text}
          maxLength={500}
          // It was asked for by pressing Add Action.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={autoFocus}
          onChange={(e) => onChange({ ...action, text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !isComposingKey(e.nativeEvent)) {
              e.preventDefault();
              onEnter();
            }
          }}
          className={`${LINE_FIELD} min-w-56 flex-[2]`}
        />
        <div className="flex min-w-60 flex-1 gap-2">
          <DateInput
            unstyled
            clearable={false}
            aria-label={`Due day of ${name}`}
            value={action.due ?? undefined}
            onCommit={(due) => onChange({ ...action, due: due ?? null })}
            className={`${LINE_FIELD} min-w-0 flex-1`}
          />
          <select
            aria-label={`Who ${name} is for`}
            value={action.assignee ?? ''}
            onChange={(e) => {
              track('Action', 'Changed', 'Assigned');
              onChange({ ...action, assignee: e.target.value || null });
            }}
            className={`${LINE_FIELD} min-w-0 flex-1 cursor-pointer`}
          >
            {people.map((p) => (
              <option key={p.id ?? 'them'} value={p.id ?? ''}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <GlyphButton label={`Remove ${name}`} onClick={onRemove}>
        <Icon.Close size={16} />
      </GlyphButton>
    </li>
  );
}

/** Something from this catchup kept as a performance entry of its own. */
function SaveAsPerformance({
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
  if (!open)
    return (
      <Press look="text" className="self-start" onClick={() => setOpen(true)}>
        <Icon.Trend />
        Save as Performance
      </Press>
    );
  const save = async () => {
    const catchup = await ensureId();
    if (!catchup || !title.trim()) return;
    const saved = await change('POST', 'records', {
      record: {
        kind: 'performance',
        date: record.date,
        title: title.trim(),
        good,
        text: '',
        themes: [],
        catchup,
      },
    });
    if (!saved) return;
    track('Record', 'Created', 'Performance');
    setOpen(false);
    setTitle('');
  };
  return (
    <form
      className="flex flex-wrap items-center gap-2 rounded-xl bg-blue p-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <GoodOrBad good={good} onChange={setGood} />
      <input
        aria-label="Performance"
        placeholder="What was done"
        value={title}
        maxLength={200}
        // oxlint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        onChange={(e) => setTitle(e.target.value)}
        className={`${LINE_FIELD} min-w-52 flex-1`}
      />
      <Press look="plain" onClick={() => setOpen(false)}>
        Cancel
      </Press>
      <Press look="own" type="submit" className="!min-h-11" disabled={!title.trim()}>
        Save
      </Press>
    </form>
  );
}

export function GoodOrBad({
  good,
  onChange,
}: {
  good: boolean;
  onChange: (good: boolean) => void;
}) {
  return (
    <div role="group" aria-label="Good or bad" className="flex gap-1.5">
      {[true, false].map((is) => (
        <button
          key={String(is)}
          type="button"
          aria-pressed={good === is}
          onClick={() => onChange(is)}
          className={`flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-own-ink ${good === is ? `${tintClass(is ? 'good' : 'bad')} shadow-[inset_0_0_0_2px_currentColor]` : 'bg-card text-body shadow-[inset_0_0_0_1px_var(--edge)] hover:bg-inner'}`}
        >
          {is ? <Icon.Award size={16} /> : <Icon.Flag size={16} />}
          {is ? 'Good' : 'Bad'}
        </button>
      ))}
    </div>
  );
}

function PerformanceStrips({ id }: { id: string | null }) {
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
function Beside({ id, folded }: { id: string | null; folded: boolean }) {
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
            <Reminders catchupId={id ?? 'new'} />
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
          <Reminders catchupId={id ?? 'new'} />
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

function ReminderForNext({ ensureId }: { ensureId: () => Promise<string | null> }) {
  const { change } = usePersonPage();
  const toast = useToast();
  const [text, setText] = useState<string | null>(null);
  if (text === null)
    return (
      <Press look="text" className="!text-ink" onClick={() => setText('')}>
        <Icon.Reminder className="text-okay-ink" />
        Add a reminder for next time
      </Press>
    );
  return (
    <form
      className="flex min-w-64 flex-1 items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void (async () => {
          const after = await ensureId();
          if (!after || !text.trim()) return;
          if (await change('POST', 'reminders', { text: text.trim(), doneOn: null, after })) {
            setText(null);
            toast.success('It will come up next time');
          }
        })();
      }}
    >
      <input
        aria-label="Reminder for next time"
        placeholder="Ask how it went"
        value={text}
        maxLength={500}
        // oxlint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        onChange={(e) => setText(e.target.value)}
        className={`${LINE_FIELD} min-w-0 flex-1`}
      />
      <Press look="plain" type="submit" disabled={!text.trim()}>
        Add
      </Press>
      <GlyphButton label="Cancel Reminder" onClick={() => setText(null)}>
        <Icon.Close size={16} />
      </GlyphButton>
    </form>
  );
}

/** Someone who may only look: the same catchup, as words. */
function CatchupRead({ id, record }: { id: string; record: Catchup }) {
  return (
    <Card className="flex flex-col gap-5 !p-[26px] max-sm:!p-4">
      <div className="flex items-center gap-3.5">
        {record.sentiment ? <Face sentiment={record.sentiment} size={42} labelled /> : null}
        <div>
          <h2 className="text-[22px] font-semibold tracking-tight text-ink max-sm:text-lg">
            {fullDay(record.date)}
          </h2>
          {record.sentiment ? (
            <p className="text-sm text-body">{`Feeling ${FEELINGS[record.sentiment].word.toLowerCase()}`}</p>
          ) : null}
        </div>
      </div>
      {record.headline ? (
        <p className="text-[17px] font-semibold wrap-anywhere text-ink">{record.headline}</p>
      ) : null}
      {record.parts.map((part) => (
        <div key={part.id}>
          <h3 className="text-[15px] font-semibold wrap-anywhere text-ink">{part.heading}</h3>
          <Quiet className="text-[15px] wrap-anywhere whitespace-pre-line">{part.text}</Quiet>
        </div>
      ))}
      <PerformanceStrips id={id} />
      <div className="flex flex-wrap gap-2 empty:hidden">
        {record.themes.map((theme) => (
          <Pill key={theme} icon={<Icon.Tag />}>
            {theme}
          </Pill>
        ))}
      </div>
      {record.actions.length > 0 ? (
        <div className="flex flex-col gap-3">
          <Label>Actions</Label>
          <ActionRows
            from={false}
            rows={record.actions.map((action) => ({ recordId: id, from: record.date, action }))}
          />
        </div>
      ) : null}
    </Card>
  );
}

export function CatchupDrawer({
  recordId,
  onClose,
}: {
  recordId: string | null;
  onClose: () => void;
}) {
  const { person } = usePersonPage();
  const can = useCan();
  const row = person.records.find((r) => r.id === recordId);
  if (can('edit')) return <CatchupWrite recordId={recordId} onClose={onClose} />;
  return (
    <Drawer title="Catchup With {name}" onClose={onClose}>
      {row?.record.kind === 'catchup' ? <CatchupRead id={row.id} record={row.record} /> : null}
    </Drawer>
  );
}

function CatchupWrite({ recordId, onClose }: { recordId: string | null; onClose: () => void }) {
  const { person, today, act, offline, open } = usePersonPage();
  const toast = useToast();
  const phone = useBand() === 'phone';
  const { planned } = person.details;
  const { id, row, saving, ensureId } = useSavedRecord<Catchup>({
    records: person.records,
    recordId,
    act,
    tidy,
    blank: {
      kind: 'catchup',
      date: today,
      time: planned?.date === today && planned.time ? planned.time : timeNow(),
      minutes: planned?.date === today ? planned.minutes : null,
      draft: true,
      sentiment: null,
      headline: '',
      parts: [newPart()],
      themes: [],
      actions: [],
    },
  });
  const { value: record, change } = saving;
  const [dating, setDating] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const close = useSafeClose(saving, onClose);
  const set = (next: Partial<Catchup>) => change((now) => ({ ...now, ...next }));
  const addAction = () => {
    const action: Action = {
      id: crypto.randomUUID(),
      text: '',
      due: null,
      doneOn: null,
      assignee: null,
    };
    setAdded(action.id);
    change((now) => ({ ...now, actions: [...now.actions, action] }));
  };
  const finish = async () => {
    set({ draft: false });
    if (!(await saving.flush())) return;
    track('Record', 'Changed', 'Finished');
    toast.success('Catchup finished');
    onClose();
  };
  return (
    <Drawer
      title="Catchup With {name}"
      onClose={() => void close()}
      foot={
        <>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 max-sm:hidden">
            <ReminderForNext ensureId={ensureId} />
          </div>
          {record.draft ? (
            <>
              <Press look="plain" className="max-sm:hidden" onClick={() => void close()}>
                Save Draft
              </Press>
              <Press look="own" className="max-sm:w-full" onClick={() => void finish()}>
                <Icon.Check size={17} />
                Finish Catchup
              </Press>
            </>
          ) : (
            <>
              {offline || !id ? null : (
                <Press
                  look="plain"
                  className="max-sm:flex-1"
                  onClick={() =>
                    void saving.flush().then((ok) => {
                      if (ok) open({ kind: 'summary', id });
                    })
                  }
                >
                  <Icon.Mail />
                  Preview Summary
                </Press>
              )}
              <Press look="own" className="!min-h-11 max-sm:flex-1" onClick={() => void close()}>
                Done
              </Press>
            </>
          )}
        </>
      }
    >
      <div className="flex items-start gap-5 max-[900px]:flex-col max-[900px]:items-stretch">
        {phone ? <Beside id={id} folded /> : null}
        <Card className="flex flex-1 flex-col gap-[22px] !p-[26px] max-sm:!border-0 max-sm:!bg-transparent max-sm:!p-0 max-sm:!shadow-none">
          <div>
            <div className="flex items-start gap-2">
              <h2 className="min-w-0 flex-1 text-[22px] leading-tight font-semibold tracking-tight text-ink max-sm:text-lg">
                {`Catchup, ${fullDay(record.date)}`}
              </h2>
              <Press
                look="text"
                className="-my-2.5"
                aria-expanded={dating}
                onClick={() => setDating(!dating)}
              >
                {dating ? 'Hide' : 'Change Date'}
              </Press>
              {id ? (
                <GlyphButton
                  label="Delete Catchup"
                  className="-my-2.5"
                  onClick={() => open({ kind: 'delete-record', id })}
                >
                  <Icon.Trash />
                </GlyphButton>
              ) : null}
            </div>
            <p className="text-[13px] text-muted">
              {record.time ? `Started ${record.time}. ` : ''}
              {id || saving.state !== 'saved' ? (
                <SaveWords state={saving.state} />
              ) : (
                'It saves as you type.'
              )}
              {row?.addedBy.agent ? ` Added by ${row.addedBy.agent}.` : ''}
            </p>
            {dating ? (
              <div className="mt-3 grid grid-cols-3 gap-2 max-sm:grid-cols-2">
                <DateInput
                  unstyled
                  clearable={false}
                  aria-label="Date"
                  value={record.date}
                  onCommit={(date) => {
                    if (date) set({ date });
                  }}
                  className={LINE_FIELD}
                />
                <input
                  type="time"
                  aria-label="Started at"
                  value={record.time ?? ''}
                  onChange={(e) => set({ time: e.target.value || null })}
                  className={LINE_FIELD}
                />
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={1440}
                  aria-label="Minutes"
                  placeholder="Minutes"
                  value={record.minutes ?? ''}
                  onChange={(e) => {
                    const minutes = Math.round(Number(e.target.value));
                    set({ minutes: minutes > 0 ? Math.min(minutes, 1440) : null });
                  }}
                  className={LINE_FIELD}
                />
              </div>
            ) : null}
          </div>
          <SaveNote saving={saving} />
          <Feelings value={record.sentiment} onPick={(sentiment) => set({ sentiment })} />
          <div className="flex flex-col gap-2.5">
            <Label>Notes</Label>
            {record.parts.map((part) => (
              <Part
                key={part.id}
                part={part}
                onChange={(next) =>
                  change((now) => ({
                    ...now,
                    parts: now.parts.map((p) => (p.id === next.id ? next : p)),
                  }))
                }
                onRemove={
                  record.parts.length > 1
                    ? () =>
                        change((now) => ({
                          ...now,
                          parts: now.parts.filter((p) => p.id !== part.id),
                        }))
                    : null
                }
              />
            ))}
            <Press
              look="text"
              className="self-start"
              onClick={() => change((now) => ({ ...now, parts: [...now.parts, newPart()] }))}
            >
              <Icon.Plus />
              Add Topic
            </Press>
          </div>
          <div className="flex flex-col gap-2.5">
            <Label>In One Line</Label>
            <input
              aria-label="In one line"
              placeholder="What this catchup came to, for the Timeline"
              value={record.headline}
              maxLength={200}
              onChange={(e) => set({ headline: e.target.value })}
              className={LINE_FIELD}
            />
          </div>
          <ThemeField themes={record.themes} onChange={(themes) => set({ themes })} />
          <PerformanceStrips id={id} />
          <SaveAsPerformance record={record} ensureId={ensureId} />
          <div className="flex flex-col gap-2.5">
            <Label>Actions</Label>
            {record.actions.length > 0 ? (
              <ul className="flex flex-col gap-3">
                {record.actions.map((action) => (
                  <ActionLine
                    key={action.id}
                    action={action}
                    autoFocus={action.id === added}
                    onEnter={addAction}
                    onChange={(next) =>
                      change((now) => ({
                        ...now,
                        actions: now.actions.map((a) => (a.id === next.id ? next : a)),
                      }))
                    }
                    onRemove={() =>
                      change((now) => ({
                        ...now,
                        actions: now.actions.filter((a) => a.id !== action.id),
                      }))
                    }
                  />
                ))}
              </ul>
            ) : null}
            <Press look="text" className="self-start" onClick={addAction}>
              <Icon.Plus />
              Add Action
            </Press>
          </div>
          {phone ? <ReminderForNext ensureId={ensureId} /> : null}
        </Card>
        {phone ? null : <Beside id={id} folded={false} />}
      </div>
    </Drawer>
  );
}
