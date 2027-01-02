'use client';

// One catchup: written, finished, or read back. What to bring to it stays beside it the whole time.
import { RECORD_LIMITS, type Catchup, type Drafts } from '@livemanage/people';
import { DateInput } from '@liveworkspace/ui';
import { useRef, useState } from 'react';
import { fullDay } from '@/lib/person/dates';
import { useSavedRecord } from '@/lib/person/useSavedRecord';
import { track } from '@/lib/telemetry';
import { useToast } from '@/hooks/ui/useToast';
import { ActionRows } from './ActionRows';
import { ActionsField, actionsFrom, writtenActions } from './ActionsField';
import { TidyWithAi } from './AiDraft';
import { Card, Face, FEELINGS, GlyphButton, Label, LINE_FIELD, Pill, Press, Quiet } from './bits';
import { Beside, PerformanceStrips, ReminderForNext } from './CatchupBeside';
import { Feelings, newTopic, SaveAsPerformance, Topic } from './CatchupFields';
import { useCan, usePersonPage } from './context';
import { Drawer } from './Drawer';
import { showAlert } from './field-errors';
import * as Icon from './icons';
import { SaveNote, SaveWords, useSafeToLeave } from './SaveNote';
import { ThemeField } from './ThemeField';
import { useBand } from './useBand';

const tidy = (record: Catchup): Catchup => ({
  ...record,
  parts: record.parts.filter((p) => p.heading.trim() || p.text.trim()),
  actions: writtenActions(record.actions),
});

const timeNow = () => new Date().toTimeString().slice(0, 5);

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
    <Drawer onClose={onClose}>
      {row?.record.kind === 'catchup' ? <CatchupRead id={row.id} record={row.record} /> : null}
    </Drawer>
  );
}

function CatchupWrite({ recordId, onClose }: { recordId: string | null; onClose: () => void }) {
  const { person, as, today, act, offline, open } = usePersonPage();
  const toast = useToast();
  const phone = useBand() === 'phone';
  const { id, row, saving, ensureId } = useSavedRecord<Catchup>({
    records: person.records,
    recordId,
    act,
    tidy,
    blank: {
      kind: 'catchup',
      date: today,
      time: timeNow(),
      minutes: null,
      draft: true,
      sentiment: null,
      headline: '',
      parts: [newTopic()],
      themes: [],
      actions: [],
    },
  });
  const { value: record, change } = saving;
  const [dating, setDating] = useState(false);
  const mayLeave = useSafeToLeave(saving);
  const close = async () => {
    if (await mayLeave()) onClose();
  };
  const set = (next: Partial<Catchup>) => change((now) => ({ ...now, ...next }));
  const takeTidied = (draft: Drafts['notes']) => {
    const was = record;
    const has = new Set(was.themes.map((t) => t.toLowerCase()));
    set({
      ...(draft.parts.length
        ? { parts: draft.parts.map((p) => ({ ...p, id: crypto.randomUUID(), shared: false })) }
        : {}),
      headline: was.headline || draft.headline,
      themes: [...was.themes, ...draft.themes.filter((t) => !has.has(t.toLowerCase()))],
      actions: [...was.actions, ...actionsFrom(draft.actions, as.who.id)],
    });
    // It saves as it is typed, so the words it replaced have to be one press away.
    toast.success('Notes tidied', {
      action: {
        label: 'Undo',
        onSelect: () =>
          set({
            parts: was.parts,
            headline: was.headline,
            themes: was.themes,
            actions: was.actions,
          }),
      },
    });
  };
  const form = useRef<HTMLDivElement>(null);
  const finish = async () => {
    set({ draft: false });
    // Why not is at the top, which may be a long way up from the button.
    if (!(await saving.flush())) return showAlert(form.current);
    track('Record', 'Changed', 'Finished');
    toast.success('Catchup finished');
    onClose();
  };
  return (
    <Drawer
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
      <div
        ref={form}
        className="flex items-start gap-5 max-[900px]:flex-col max-[900px]:items-stretch"
      >
        {phone ? <Beside id={id} ensureId={ensureId} folded /> : null}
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
                  max={RECORD_LIMITS.minutes}
                  aria-label="Minutes"
                  placeholder="Minutes"
                  value={record.minutes ?? ''}
                  onChange={(e) => {
                    const minutes = Math.round(Number(e.target.value));
                    set({ minutes: minutes > 0 ? Math.min(minutes, RECORD_LIMITS.minutes) : null });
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
              <Topic
                key={part.id}
                part={part}
                about={[
                  record.headline && `In one line: ${record.headline}`,
                  record.sentiment && `They felt: ${FEELINGS[record.sentiment].word}`,
                  ...record.parts.map(
                    (p) =>
                      p.id !== part.id && p.text.trim() && `${p.heading || 'Notes'}: ${p.text}`,
                  ),
                ]}
                room={Math.max(
                  0,
                  RECORD_LIMITS.text -
                    record.parts.reduce((n, p) => n + (p.id === part.id ? 0 : p.text.length), 0),
                )}
                onChange={(next) =>
                  change((now) => ({
                    ...now,
                    parts: now.parts.map((p) => (p.id === part.id ? { ...p, ...next } : p)),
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
              onClick={() => change((now) => ({ ...now, parts: [...now.parts, newTopic()] }))}
            >
              <Icon.Plus />
              Add Topic
            </Press>
            <TidyWithAi
              notes={record.parts
                .flatMap((p) => [p.heading, p.text])
                .filter(Boolean)
                .join('\n')}
              onTake={takeTidied}
            />
          </div>
          <div className="flex flex-col gap-2.5">
            <Label>In One Line</Label>
            <input
              aria-label="In one line"
              placeholder="What this catchup came to, for the Timeline"
              value={record.headline}
              maxLength={RECORD_LIMITS.title}
              onChange={(e) => set({ headline: e.target.value })}
              className={LINE_FIELD}
            />
          </div>
          <ThemeField themes={record.themes} onChange={(themes) => set({ themes })} />
          <PerformanceStrips id={id} />
          <SaveAsPerformance record={record} ensureId={ensureId} />
          <ActionsField
            actions={record.actions}
            onChange={(next) => change((now) => ({ ...now, actions: next(now.actions) }))}
          />
          {phone ? <ReminderForNext ensureId={ensureId} /> : null}
        </Card>
        {phone ? null : <Beside id={id} ensureId={ensureId} folded={false} />}
      </div>
    </Drawer>
  );
}
