'use client';

import { isEmail, type Nudge, type PersonDetails } from '@livemanage/people';
import { DateClear, DateInput } from '@liveworkspace/ui';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { ImageUploadError } from '@liveworkspace/workbench/lib/upload-image';
import { DialogTabs } from '@liveworkspace/workbench/components/dialogs/DialogTabs';
import { useId, useState } from 'react';
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { useToast } from '@/hooks/ui/useToast';
import { useTokenTeams } from '@/lib/explorer-host';
import { keepPhoto } from '@/lib/person/photo';
import { nextCatchup, RHYTHM_OPTIONS } from '@/lib/person/reading';
import { refusalWords } from '@/lib/person/usePerson';
import { ActionsTo } from './ActionsTo';
import { LINE_FIELD, Quiet } from './bits';
import { firstName, usePersonPage } from './context';
import { useProblems, WHOLE_EMAIL } from './field-errors';
import { Choice, Field, FormFoot, FormHead, Part } from './Form';
import { detailsHeroArt, planHeroArt } from './hero-art';
import * as Icon from './icons';
import { PhotoField } from './Photo';
import { RoleField } from './RoleField';
import { TeamField } from './TeamField';

const NUDGES: readonly { value: Nudge['mode']; label: string }[] = [
  { value: 'usual', label: 'As Usual' },
  { value: 'days', label: 'After a Few Days' },
  { value: 'off', label: 'Off' },
];

const TABS = ['about', 'catchups', 'actions'] as const;
const TAB_ICONS = {
  about: <Icon.Edit />,
  catchups: <Icon.Catchup size={18} />,
  actions: <Icon.Actions size={18} />,
};
type Tab = (typeof TABS)[number];
const TAB_WORDS: Record<Tab, string> = {
  about: 'About Them',
  catchups: 'Catchups',
  actions: 'Actions',
};

export function DetailsDialog({
  plan = false,
  first: firstTab = 'about',
  onClose,
}: {
  /** Only the next catchup's day. */
  plan?: boolean;
  first?: Tab;
  onClose: () => void;
}) {
  const { person, act, as, offline, today } = usePersonPage();
  const toast = useToast();
  const { accountUserId } = useAccountBootstrap();
  const teams = useTokenTeams(!!accountUserId);
  const titleId = useId();
  const [tab, setTab] = useState<Tab>(firstTab);
  const [was] = useState(person);
  const [name, setName] = useState(person.name);
  const [details, setDetails] = useState<PersonDetails>(() => {
    const due = plan && !person.details.planned ? nextCatchup(person, today) : null;
    // It opens on the day their rhythm makes it due, or today where that has passed.
    return due
      ? {
          ...person.details,
          planned: { date: due.date < today ? today : due.date },
        }
      : person.details;
  });
  const [photo, setPhoto] = useState<File | string | null>(person.details.photo);
  /** An email the server wouldn't take. */
  const [refused, setRefused] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [board, setBoard] = useState(!!details.actionsTo && details.actionsTo !== 'file');
  const set = (next: Partial<PersonDetails>) => setDetails((now) => ({ ...now, ...next }));
  const { planned, nudge } = details;
  const text = (key: 'title' | 'relation', label: string, placeholder: string) => (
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
  const email = details.email?.trim() ?? '';
  // Moving a catchup asks for nothing but its day.
  const now = {
    name: !plan && !name.trim() && 'Add their name.',
    team: !plan && !details.team.trim() && 'Add their team.',
    email: !plan && !!email && (!isEmail(email) || email === refused) && WHOLE_EMAIL,
    board: !plan && board && !details.actionsTo && 'Pick a plan, or choose another place.',
  } as const;
  const problems = useProblems(now);
  const save = async () => {
    if (problems.stop()) {
      // The first one's tab may not be the one showing.
      setTab(now.name || now.team || now.email ? 'about' : 'actions');
      return;
    }
    setBusy(true);
    let kept: string | null;
    try {
      kept =
        photo instanceof File
          ? await keepPhoto(as.who.id, photo, offline ? 'browser' : { personId: person.id })
          : photo;
    } catch (err) {
      setBusy(false);
      toast.error(err instanceof ImageUploadError ? err.message : 'Could not upload that photo.');
      return;
    }
    // Only what was changed here, so what someone else changed meanwhile stays.
    const written: PersonDetails = { ...details, photo: kept, email: email || null };
    const changed = Object.fromEntries(
      Object.entries(written).filter(
        ([key, value]) =>
          JSON.stringify(value) !== JSON.stringify(was.details[key as keyof PersonDetails]),
      ),
    );
    const answer = await act('PATCH', '', {
      ...(name.trim() === was.name ? {} : { name }),
      details: changed,
    });
    setBusy(false);
    if (answer.ok) return onClose();
    if (answer.body.error === 'invalid' && answer.body.field === 'email') {
      setRefused(email);
      setTab('about');
      problems.show('email');
    } else toast.error(refusalWords(answer));
  };
  const first = firstName(name.trim() || person.name);
  const about = (
    <>
      <PhotoField
        id={person.id}
        name={name}
        colour={details.style.colour}
        value={photo}
        as={as}
        onChange={setPhoto}
      >
        <Field label="Name" wrong={problems.of('name')}>
          {(id, told) => (
            <input
              id={id}
              {...told}
              value={name}
              maxLength={200}
              onChange={(e) => setName(e.target.value)}
              className={LINE_FIELD}
            />
          )}
        </Field>
      </PhotoField>
      <hr className="border-edge" />
      <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
        <RoleField compact value={details.title} onChange={(title) => set({ title })} />
        <TeamField
          compact
          value={details.team}
          teams={teams}
          wrong={problems.of('team')}
          onChange={(team) => set({ team })}
        />
        {text('relation', 'How You Know Them', 'Reports to you')}
        <div className="relative">
          <Field label="Since">
            {(id) => (
              <DateInput
                id={id}
                unstyled
                clearable={false}
                value={details.since ?? undefined}
                onCommit={(since) => set({ since: since ?? null })}
                className={LINE_FIELD}
              />
            )}
          </Field>
          <span className="absolute top-0 right-0 flex h-5">
            <DateClear
              label="Clear Since"
              shown={!!details.since}
              onClear={() => set({ since: null })}
            />
          </span>
        </div>
      </div>
      <Field
        label="Email"
        wrong={problems.of('email')}
        note={<Quiet>Only for sending them summaries. Adding it tells them nothing.</Quiet>}
      >
        {(id, told) => (
          <input
            id={id}
            type="email"
            value={details.email ?? ''}
            placeholder="name@example.com"
            maxLength={254}
            {...told}
            onChange={(e) => set({ email: e.target.value || null })}
            className={LINE_FIELD}
          />
        )}
      </Field>
    </>
  );
  const when = (
    <Part
      icon={<Icon.Meeting />}
      tint="teal"
      title="Next Catchup"
      aside={
        <DateClear
          label="Clear the next catchup"
          shown={!!planned}
          onClear={() => set({ planned: null })}
        />
      }
    >
      <DateInput
        unstyled
        clearable={false}
        aria-label="Day of the next catchup"
        value={planned?.date}
        onCommit={(date) => set({ planned: date ? { date } : null })}
        className={LINE_FIELD}
      />
      <Quiet>
        {planned && planned.date < today
          ? 'That day has passed. It counts as overdue until you catch up or move it.'
          : 'The rhythm carries on from the day you have it.'}
      </Quiet>
    </Part>
  );
  const catchups = (
    <>
      <Part icon={<Icon.Rhythm />} tint="own" title="How Often Do You Catch Up?">
        <Choice
          label="How often"
          className="max-sm:grid max-sm:grid-cols-2"
          options={RHYTHM_OPTIONS}
          value={details.rhythm}
          onChange={(rhythm) => set({ rhythm })}
        />
      </Part>
      {when}
      <Part
        icon={<Icon.Bell />}
        tint="blue"
        title={`Remind Me When It Has Been a While With ${first}`}
      >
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
                const days = Math.min(365, Math.max(1, Math.round(Number(e.target.value)) || 1));
                set({ nudge: { mode: 'days', days } });
              }}
              className={`${LINE_FIELD} !w-24`}
            />
            days without a catchup
          </label>
        ) : (
          <Quiet>
            {nudge.mode === 'usual'
              ? 'One email to whoever keeps this file, a little after a catchup is due.'
              : 'No emails about a catchup being due.'}
          </Quiet>
        )}
      </Part>
    </>
  );
  const shown = {
    about,
    catchups: plan ? when : catchups,
    actions: (
      <ActionsTo
        value={details.actionsTo}
        board={board}
        onBoard={setBoard}
        wrong={problems.of('board')}
        onChange={(actionsTo) => set({ actionsTo })}
      />
    ),
  };
  return (
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      size="xl"
      phoneSheet="tall"
      className="!max-w-[600px]"
    >
      <FormHead
        titleId={titleId}
        title={plan ? 'Schedule the Next Catchup' : 'Details'}
        art={plan ? planHeroArt : detailsHeroArt}
        help={plan ? 'nextCatchup' : 'details'}
        subtitle={plan ? 'A note for you. It invites nobody.' : 'Only a name and team are needed.'}
        onClose={onClose}
      />
      {plan ? null : (
        <DialogTabs
          tabs={TABS}
          labels={TAB_WORDS}
          icons={TAB_ICONS}
          value={tab}
          onChange={setTab}
          idPrefix={titleId}
          ariaLabel="Details"
        />
      )}
      <form
        ref={problems.root}
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void save();
        }}
      >
        {/* They lie in one cell, so the dialog keeps its height as the tabs change. */}
        <div className="grid min-h-0 flex-1 overflow-y-auto">
          {(plan ? (['catchups'] as const) : TABS).map((name) => (
            <div
              key={name}
              {...(plan
                ? {}
                : {
                    role: 'tabpanel',
                    id: `${titleId}-panel-${name}`,
                    'aria-labelledby': `${titleId}-tab-${name}`,
                  })}
              className={`col-start-1 row-start-1 flex min-w-0 flex-col gap-5 p-6 max-sm:p-4 ${plan || name === tab ? '' : 'invisible max-sm:hidden'}`}
            >
              {shown[name]}
            </div>
          ))}
        </div>
        <FormFoot onClose={onClose} save={plan ? 'Schedule' : 'Save'} disabled={busy} />
      </form>
    </Dialog>
  );
}
