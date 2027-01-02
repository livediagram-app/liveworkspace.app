'use client';

// Changing a journey's phases and steps, and turning one step into an action.
import type { RecordDTO } from '@livemanage/api-schema';
import {
  stepsOf,
  tidyJourney,
  withAction,
  withoutAction,
  type Action,
  type Journey,
} from '@livemanage/people';
import { useState } from 'react';
import type { Row } from '@/lib/person/reading';
import { useJourneyChange } from '@/lib/person/useJourneyChange';
import { track } from '@/lib/telemetry';
import { ActionFields, NO_ACTION } from './ActionDialog';
import { GlyphButton, Press } from './bits';
import { usePersonPage } from './context';
import { useProblems } from './field-errors';
import { FormDialog } from './Form';
import { journeyHeroArt } from './hero-art';
import * as Icon from './icons';
import { JourneyFields, NO_NAME } from './JourneyFields';
import { useOpenedOn } from './SaveNote';
import { useDeleteRecord } from './useDeleteRecord';

const journeyIn = (rows: readonly RecordDTO[], id: string) => {
  const row = rows.find((r) => r.id === id);
  return row?.record.kind === 'journey' ? { row, journey: row.record } : null;
};

export function EditJourney({ id, onClose }: { id: string; onClose: () => void }) {
  const { person, change } = usePersonPage();
  const remove = useDeleteRecord();
  const found = journeyIn(person.records, id);
  const [journey, setJourney] = useState<Journey | null>(found?.journey ?? null);
  const [busy, setBusy] = useState(false);
  const { version, newer, conflict } = useOpenedOn(found?.row, busy, (theirs) => {
    if (theirs.kind === 'journey') setJourney(theirs);
  });
  const problems = useProblems({ title: !journey?.title.trim() && NO_NAME });
  if (!journey || !found) return null;
  const save = async () => {
    setBusy(true);
    const saved = await change('PUT', `records/${id}`, { version, record: tidyJourney(journey) });
    setBusy(false);
    if (saved) onClose();
  };
  return (
    <FormDialog
      title="Edit Journey"
      art={journeyHeroArt}
      help="journeys"
      size="3xl"
      aside={
        <GlyphButton
          label="Delete Journey"
          onClick={() => {
            onClose();
            remove(found.row);
          }}
        >
          <Icon.Trash />
        </GlyphButton>
      }
      save="Save"
      disabled={busy || newer}
      problems={problems}
      onSave={() => void save()}
      onClose={onClose}
    >
      {conflict}
      <JourneyFields
        journey={journey}
        wrong={problems.of('title')}
        onChange={(next) => setJourney((now) => now && next(now))}
      />
    </FormDialog>
  );
}

/** A step as an action: what, when and who. Nothing is made until it is saved. */
export function StepAction({
  id,
  step,
  onClose,
}: {
  id: string;
  step: string;
  onClose: () => void;
}) {
  const { person } = usePersonPage();
  const found = journeyIn(person.records, id);
  return found ? (
    <StepForm row={{ ...found.row, record: found.journey }} step={step} onClose={onClose} />
  ) : null;
}

function StepForm({
  row,
  step,
  onClose,
}: {
  row: Row<Journey>;
  step: string;
  onClose: () => void;
}) {
  const journey = row.record;
  const changeJourney = useJourneyChange(row);
  const was = stepsOf(journey).find((s) => s.id === step);
  const [newId] = useState(() => crypto.randomUUID());
  const made = (now: Journey) => withAction(now, step, newId);
  const actionOf = (now: Journey) => {
    const id = stepsOf(now).find((s) => s.id === step)?.action;
    return now.actions.find((a) => a.id === id);
  };
  const [action, setAction] = useState<Action | null>(() => actionOf(made(journey)) ?? null);
  const [busy, setBusy] = useState(false);
  const problems = useProblems({ text: !action?.text.trim() && NO_ACTION });
  if (!action || !was) return null;
  const isNew = was.action === null;
  const send = async (next: (now: Journey) => Journey) => {
    setBusy(true);
    const saved = await changeJourney(next);
    setBusy(false);
    if (!saved) return;
    if (isNew) track('Action', 'Created', 'Step');
    onClose();
  };
  const { text, due, assignee } = action;
  // Only what this form asks is changed, so a tick or a card made meanwhile stays.
  const write = (now: Journey): Journey => {
    const next = made(now);
    const at = actionOf(next)?.id;
    return {
      ...next,
      actions: next.actions.map((a) => (a.id === at ? { ...a, text, due, assignee } : a)),
    };
  };
  return (
    <FormDialog
      title={isNew ? 'Make Action' : 'Edit Action'}
      art={journeyHeroArt}
      help="journeys"
      size="lg"
      subtitle={`From ${journey.title}. Finishing it ticks the step.`}
      aside={
        isNew || action.sentTo ? null : (
          <Press
            look="text"
            disabled={busy}
            onClick={() => void send((now) => withoutAction(now, step))}
          >
            Back to a Step
          </Press>
        )
      }
      save={isNew ? 'Make Action' : 'Save'}
      disabled={busy}
      problems={problems}
      onSave={() => void send(write)}
      onClose={onClose}
    >
      <ActionFields
        action={action}
        wrong={problems.of('text')}
        onChange={setAction}
        about={was.text}
      />
    </FormDialog>
  );
}
