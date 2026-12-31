'use client';

import type { Nudge, PersonDetails, Rhythm } from '@livepeople/people';
import { DateInput } from '@liveworkspace/ui';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useId, useState } from 'react';
import { useToast } from '@/hooks/ui/useToast';
import { refusalWords } from '@/lib/person/usePerson';
import { LINE_FIELD, Press, Quiet } from './bits';
import { firstName, usePersonPage } from './context';
import { Choice, Field, FormFoot, FormHead } from './Form';
import { detailsHeroArt, planHeroArt } from './hero-art';

export const RHYTHM_OPTIONS: readonly { value: Rhythm; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'fortnightly', label: 'Fortnightly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'none', label: 'None' },
];

const NUDGES: readonly { value: Nudge['mode']; label: string }[] = [
  { value: 'usual', label: 'As Usual' },
  { value: 'days', label: 'After a Few Days' },
  { value: 'off', label: 'Off' },
];

export function DetailsDialog({ plan = false, onClose }: { plan?: boolean; onClose: () => void }) {
  const { person, act, today } = usePersonPage();
  const toast = useToast();
  const titleId = useId();
  const [name, setName] = useState(person.name);
  const [details, setDetails] = useState<PersonDetails>(person.details);
  const [wrong, setWrong] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (next: Partial<PersonDetails>) => setDetails((now) => ({ ...now, ...next }));
  const { planned, nudge } = details;
  const text = (key: 'title' | 'team' | 'relation', label: string, placeholder: string) => (
    <Field label={label}>
      {(id) => (
        <input
          id={id}
          value={details[key]}
          placeholder={placeholder}
          maxLength={200}
          onChange={(e) => set({ [key]: e.target.value })}
          className={LINE_FIELD}
        />
      )}
    </Field>
  );
  const save = async () => {
    setBusy(true);
    // The style and the scale have panels of their own, and may have changed since this one opened.
    const { style: _s, scale: _c, ...changed } = details;
    const answer = await act('PATCH', '', {
      ...(name.trim() === person.name ? {} : { name }),
      details: { ...changed, email: changed.email?.trim() || null },
    });
    setBusy(false);
    if (answer.ok) return onClose();
    if (answer.body.error === 'invalid' && answer.body.field === 'email')
      setWrong('That isn’t a whole email address.');
    else toast.error(refusalWords(answer));
  };
  const planning = (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-ink">Next Catchup</h3>
      <DateInput
        unstyled
        aria-label="Day of the next catchup"
        value={planned?.date}
        onCommit={(date) =>
          set({
            planned: date
              ? { date, time: planned?.time ?? null, minutes: planned?.minutes ?? null }
              : null,
          })
        }
        className={LINE_FIELD}
      />
      <div className="grid grid-cols-2 gap-2">
        <input
          type="time"
          aria-label="Time of the next catchup"
          disabled={!planned}
          value={planned?.time ?? ''}
          onChange={(e) =>
            planned && set({ planned: { ...planned, time: e.target.value || null } })
          }
          className={LINE_FIELD}
        />
        <select
          aria-label="How long"
          disabled={!planned}
          value={planned?.minutes ?? ''}
          onChange={(e) =>
            planned && set({ planned: { ...planned, minutes: Number(e.target.value) || null } })
          }
          className={`${LINE_FIELD} cursor-pointer`}
        >
          <option value="">How long</option>
          {[15, 30, 45, 60, 90, 120].map((m) => (
            <option key={m} value={m}>{`${m} minutes`}</option>
          ))}
          {planned?.minutes && ![15, 30, 45, 60, 90, 120].includes(planned.minutes) ? (
            <option value={planned.minutes}>{`${planned.minutes} minutes`}</option>
          ) : null}
        </select>
      </div>
      {planned && planned.date < today ? (
        <Quiet>That day has passed. It counts as overdue until you catch up or move it.</Quiet>
      ) : null}
    </div>
  );
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="md" phoneSheet="tall">
      <FormHead
        titleId={titleId}
        title={plan ? 'Plan the Next Catchup' : 'Details'}
        art={plan ? planHeroArt : detailsHeroArt}
        help={plan ? 'nextCatchup' : 'details'}
        subtitle={plan ? 'A note for you. It invites nobody.' : 'Only a name is needed.'}
        onClose={onClose}
      />
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && !busy) void save();
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6 max-sm:p-4">
          {plan ? planning : null}
          {plan ? null : (
            <>
              <Field label="Name">
                {(id) => (
                  <input
                    id={id}
                    required
                    value={name}
                    maxLength={200}
                    onChange={(e) => setName(e.target.value)}
                    className={LINE_FIELD}
                  />
                )}
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                {text('title', 'Job Title', 'Senior Engineer')}
                {text('team', 'Team', 'Storefront')}
                {text('relation', 'How You Know Them', 'Reports to you')}
                <Field label="Since">
                  {(id) => (
                    <DateInput
                      id={id}
                      unstyled
                      value={details.since ?? undefined}
                      onCommit={(since) => set({ since: since ?? null })}
                      className={LINE_FIELD}
                    />
                  )}
                </Field>
              </div>
              <Field label="Email, If You Want to Send Summaries">
                {(id) => (
                  <>
                    <input
                      id={id}
                      type="email"
                      value={details.email ?? ''}
                      placeholder="name@example.com"
                      maxLength={254}
                      aria-invalid={!!wrong}
                      onChange={(e) => {
                        setWrong(null);
                        set({ email: e.target.value || null });
                      }}
                      className={LINE_FIELD}
                    />
                    {wrong ? (
                      <p role="alert" className="text-sm font-medium text-bad-ink">
                        {wrong}
                      </p>
                    ) : (
                      <Quiet>Adding it tells them nothing and shares nothing.</Quiet>
                    )}
                  </>
                )}
              </Field>
            </>
          )}
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-ink">How Often Do You Catch Up?</h3>
            <Choice
              label="How often"
              options={RHYTHM_OPTIONS}
              value={details.rhythm}
              onChange={(rhythm) => set({ rhythm })}
            />
          </div>
          {plan ? null : planning}
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-ink">
              {`Remind Me When It Has Been a While With ${firstName(name || person.name)}`}
            </h3>
            <Choice
              label="When to remind"
              options={NUDGES}
              value={nudge.mode}
              onChange={(mode) => set({ nudge: mode === 'days' ? { mode, days: 21 } : { mode } })}
            />
            {nudge.mode === 'days' ? (
              <label className="flex items-center gap-2.5 text-sm text-body">
                Email me after
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={365}
                  aria-label="Days without a catchup"
                  value={nudge.days}
                  onChange={(e) => {
                    const days = Math.min(
                      365,
                      Math.max(1, Math.round(Number(e.target.value)) || 1),
                    );
                    set({ nudge: { mode: 'days', days } });
                  }}
                  className={`${LINE_FIELD} !w-24`}
                />
                days without a catchup
              </label>
            ) : nudge.mode === 'usual' ? (
              <Quiet>One email to whoever keeps this file, a little after a catchup is due.</Quiet>
            ) : null}
          </div>
        </div>
        <FormFoot
          onClose={onClose}
          save="Save"
          disabled={!name.trim() || busy}
          aside={
            plan && planned ? (
              <Press look="text" onClick={() => set({ planned: null })}>
                Clear the Date
              </Press>
            ) : null
          }
        />
      </form>
    </Dialog>
  );
}
