'use client';

// Changing a journey's phases and steps, and turning one step into an action.
import type { RecordDTO } from '@livepeople/api-schema';
import {
  stepsOf,
  tidyJourney,
  withAction,
  withoutAction,
  type Action,
  type Journey,
} from '@livepeople/people';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useId, useState } from 'react';
import { track } from '@/lib/telemetry';
import { ActionFields } from './ActionDialog';
import { GlyphButton, Press } from './bits';
import { usePersonPage } from './context';
import { FormFoot, FormHead } from './Form';
import { journeyHeroArt } from './hero-art';
import * as Icon from './icons';
import { JourneyFields } from './JourneyFields';
import { useDeleteRecord } from './useDeleteRecord';

const journeyIn = (rows: readonly RecordDTO[], id: string) => {
  const row = rows.find((r) => r.id === id);
  return row?.record.kind === 'journey' ? { row, journey: row.record } : null;
};

export function EditJourney({ id, onClose }: { id: string; onClose: () => void }) {
  const { person, change } = usePersonPage();
  const titleId = useId();
  const remove = useDeleteRecord();
  const found = journeyIn(person.records, id);
  const [journey, setJourney] = useState<Journey | null>(found?.journey ?? null);
  // The version it was opened on, so a save never covers a change made meanwhile.
  const [version] = useState(found?.row.version ?? 0);
  const [busy, setBusy] = useState(false);
  if (!journey || !found) return null;
  const save = async () => {
    if (!journey.title.trim() || busy) return;
    setBusy(true);
    const saved = await change('PUT', `records/${id}`, { version, record: tidyJourney(journey) });
    setBusy(false);
    if (saved) onClose();
  };
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="3xl" phoneSheet="tall">
      <FormHead
        titleId={titleId}
        title="Edit Journey"
        art={journeyHeroArt}
        help="journeys"
        onClose={onClose}
      />
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6 max-sm:p-4">
          <JourneyFields
            journey={journey}
            onChange={(next) => setJourney((now) => now && next(now))}
          />
        </div>
        <FormFoot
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
          onClose={onClose}
          save="Save"
          disabled={busy || !journey.title.trim()}
        />
      </form>
    </Dialog>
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
  const { person, change } = usePersonPage();
  const titleId = useId();
  const found = journeyIn(person.records, id);
  const [version] = useState(found?.row.version ?? 0);
  const was = found ? stepsOf(found.journey).find((s) => s.id === step) : undefined;
  const [journey] = useState(() =>
    found ? withAction(found.journey, step, crypto.randomUUID()) : null,
  );
  const actionId = journey && stepsOf(journey).find((s) => s.id === step)?.action;
  const [action, setAction] = useState<Action | null>(
    () => journey?.actions.find((a) => a.id === actionId) ?? null,
  );
  const [busy, setBusy] = useState(false);
  if (!journey || !found || !action || !was) return null;
  const isNew = was.action === null;
  const send = async (record: Journey) => {
    if (busy) return;
    setBusy(true);
    const saved = await change('PUT', `records/${id}`, { version, record });
    setBusy(false);
    if (!saved) return;
    if (isNew) track('Action', 'Created', 'Step');
    onClose();
  };
  const ready = action.text.trim() !== '';
  const save = () =>
    ready &&
    void send({
      ...journey,
      actions: journey.actions.map((a) => (a.id === action.id ? action : a)),
    });
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="lg">
      <FormHead
        titleId={titleId}
        title={isNew ? 'Make Action' : 'Edit Action'}
        art={journeyHeroArt}
        help="journeys"
        subtitle={`From ${found.journey.title}. Finishing it ticks the step.`}
        onClose={onClose}
      />
      <form
        className="flex flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="flex flex-col gap-4 p-6 max-sm:p-4">
          <ActionFields action={action} onChange={setAction} about={was.text} />
        </div>
        <FormFoot
          aside={
            isNew || action.sentTo ? null : (
              <Press look="text" onClick={() => void send(withoutAction(found.journey, step))}>
                Back to a Step
              </Press>
            )
          }
          onClose={onClose}
          save={isNew ? 'Make Action' : 'Save'}
          disabled={busy || !ready}
        />
      </form>
    </Dialog>
  );
}
