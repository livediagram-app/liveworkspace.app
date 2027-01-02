'use client';

// Adding someone (livemanage/docs/specs/007-editor/screens.md "New Person").
import {
  isOwnSpace,
  isSharedSpace,
  useOwnSpaceName,
  useSpacesHere,
} from '@liveworkspace/ui/own-space';
import { DEFAULT_STYLE, isEmail, type PersonDetails, type Rhythm } from '@livemanage/people';
import { BLANK_STARTER, startedFrom, STARTERS, starterOf } from '@livemanage/templates';
import { Spinner } from '@liveworkspace/ui';
import { authHrefWithReturn } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { explorerHref } from '@liveworkspace/workbench/lib/explorer-href';
import { ImageUploadError } from '@liveworkspace/workbench/lib/upload-image';
import { useId, useState, type FormEvent } from 'react';
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { useGuestReady } from '@/hooks/persistence/useGuestReady';
import { ApiError } from '@/lib/api/core';
import { useTokenTeams } from '@/lib/explorer-host';
import { RHYTHM_OPTIONS } from '@/lib/person/reading';
import { askPerson, createKept, createPerson } from '@/lib/person/client';
import { keepPhoto } from '@/lib/person/photo';
import { useCtaAttribution } from '@/hooks/ui/useCtaAttribution';
import { track } from '@/lib/telemetry';
import { LINE_FIELD, Press } from '../person/bits';
import { Choice, Field, Wrong } from '../person/Form';
import * as Icon from '../person/icons';
import { MoodRibbon } from '../person/MoodRibbon';
import { PhotoField } from '../person/Photo';
import { StylePicker } from '../person/StylePicker';
import { RoleField } from '../person/RoleField';
import { TeamField } from '../person/TeamField';
import { Behind } from './Behind';
import { NameField } from './NameField';
import { usePeople } from './usePeople';

const LEVELS = [2, 3, 3, 2, 3, 3, 2, 2, 1, 3, 2, 1, 3, 4];
const RIBBON = LEVELS.map((level, i) => ({
  id: `${i}`,
  x: i / (LEVELS.length - 1),
  level,
  sentiment: 'good' as const,
  date: '',
}));

const PLACES: Readonly<Record<string, string>> = {
  team_forbidden: 'You’re no longer in that team. Open New Person from your own space instead.',
  folder_not_found: 'That folder is gone, or isn’t yours.',
  folder_scope_mismatch: 'That folder is in a different space.',
};
const failedWords = (err: unknown) =>
  (err instanceof ImageUploadError && err.message) ||
  (err instanceof ApiError && err.code && PLACES[err.code]) ||
  'That didn’t save. Check your connection and try again.';

const STEPS = { person: 'Step 1 of 2: The Person', style: 'Step 2 of 2: Their Style' } as const;

/** The step just arrived at takes focus, as the button that was pressed is gone, and is read from its top. */
const takeFocus = (step: HTMLElement | null) => {
  step?.focus({ preventScroll: true });
  for (let at = step?.parentElement; at; at = at.parentElement) at.scrollTop = 0;
};

/** On a phone the form is the page: the whole screen, scrolling as one. On a desktop, the dialog it is. */
const PAGE =
  '!max-w-[600px] max-h-[calc(100dvh-2rem)] overflow-y-auto phone:h-full phone:!max-h-full phone:w-full phone:!max-w-none phone:overscroll-contain phone:rounded-none phone:border-0 phone:shadow-none';
const SIDES =
  'px-[30px] phone:px-[max(1.25rem,env(safe-area-inset-left),env(safe-area-inset-right))]';

export default function NewPerson() {
  const titleId = useId();
  const [asked] = useState(() => new URLSearchParams(window.location.search));
  const { accountUserId, accountDisplayName, authLoaded } = useAccountBootstrap();
  const guestReady = useGuestReady(authLoaded && !accountUserId);
  const teams = useTokenTeams(!!accountUserId);
  const people = usePeople(accountUserId ?? null, teams);
  const [starterId, setStarterId] = useState(
    () => starterOf(asked.get('template'))?.id ?? BLANK_STARTER,
  );
  const [name, setName] = useState(() => (asked.get('q') ?? '').slice(0, 120));
  const [given, setGiven] = useState<Partial<PersonDetails>>({});
  const [photo, setPhoto] = useState<File | null>(null);
  const [picked, setPicked] = useState(false);
  const [id] = useState(() => crypto.randomUUID());
  const [step, setStep] = useState<keyof typeof STEPS>('person');
  const [moved, setMoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const countCreated = useCtaAttribution();
  const phone = useIsMobileViewport();

  const starter = starterOf(starterId)!;
  const teamId = asked.get('team');
  const team = teams.find((t) => t.id === teamId);
  // Someone made in a team's space starts in that team.
  const asGiven = { ...given, team: given.team ?? team?.name ?? '' };
  const here = !accountUserId || asked.get('offline') !== null;
  const spaces = useSpacesHere();
  const own = isOwnSpace(spaces, teamId);
  const ownSpace = useOwnSpaceName();
  const shared = !here && isSharedSpace(spaces, teamId);
  const rhythm: Rhythm = given.rhythm ?? starter.rhythm;
  const style = given.style ?? DEFAULT_STYLE;
  const go = (next: keyof typeof STEPS) => {
    setWrong(null);
    setMoved(true);
    setStep(next);
  };
  const leave = () => window.location.assign(explorerHref(''));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const typed = name.trim();
    if (!typed) return setWrong('Give them a name first.');
    if (!asGiven.team?.trim()) {
      if (step === 'style') go('person');
      return setWrong('Give them a team first.');
    }
    const email = given.email?.trim();
    if (email && !isEmail(email)) {
      if (step === 'style') go('person');
      return setWrong('That isn’t a whole email address.');
    }
    if (step === 'person') return go('style');
    setBusy(true);
    setWrong(null);
    const who = { id: accountUserId ?? '', name: accountDisplayName ?? '' };
    try {
      const kept = photo && (await keepPhoto(who.id, photo, here ? 'browser' : { teamId }));
      const ask = {
        file: startedFrom(starter, typed, { ...asGiven, photo: kept }),
        folderId: asked.get('folder'),
        teamId,
      };
      const made = here
        ? await createKept(who, ask, id)
        : await createPerson(who, ask, id).catch(async (err: unknown) => {
            // Made the first time, where its answer was lost: this is them.
            if (
              err instanceof ApiError &&
              err.status === 409 &&
              (await askPerson(id, { who }, 'GET')).ok
            )
              return id;
            throw err;
          });
      track('Person', 'Created', picked ? 'Team' : starterId === BLANK_STARTER ? 'Blank' : 'Typed');
      countCreated();
      window.location.replace(`/person/${encodeURIComponent(made)}`);
    } catch (err) {
      setWrong(failedWords(err));
      setBusy(false);
    }
  };

  if (!authLoaded || !guestReady) {
    return (
      <div className="flex h-dvh items-center justify-center bg-page" aria-busy="true">
        <Spinner />
      </div>
    );
  }
  return (
    <main className="min-h-dvh phone:bg-white phone:dark:bg-slate-900">
      {phone ? null : (
        <Behind
          id={id}
          name={name}
          details={startedFrom(starter, name, asGiven).details}
          photo={photo}
          who={{ id: accountUserId ?? '', name: accountDisplayName ?? '' }}
          teamId={here ? null : teamId}
          offline={here}
        />
      )}
      <Dialog
        open
        onClose={leave}
        titleId={titleId}
        size="xl"
        initialFocus="container"
        phoneSheet={false}
        className={PAGE}
      >
        <form
          onSubmit={(e) => void save(e)}
          noValidate
          data-person-colour={style.colour}
          className="flex min-h-0 flex-col phone:min-h-full phone:shrink-0"
        >
          <header className="person-banner relative box-content h-[124px] shrink-0 overflow-hidden phone:h-24 phone:pt-[env(safe-area-inset-top)]">
            <MoodRibbon points={RIBBON} height={124} />
            <div className="absolute bottom-5 left-[30px] text-white phone:bottom-3.5 phone:left-[max(1.25rem,env(safe-area-inset-left))]">
              <p
                aria-live="polite"
                className="mb-1 w-fit rounded-full bg-[rgb(6_16_36/0.6)] px-2.5 py-0.5 text-[13px] font-semibold"
              >
                {STEPS[step]}
              </p>
              <h1 id={titleId} className="text-[28px] leading-tight font-bold tracking-[-0.8px]">
                New Person
              </h1>
            </div>
          </header>
          <div
            className={`flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto py-6 phone:flex-none phone:overflow-visible ${SIDES}`}
          >
            {shared ? (
              <p className="rounded-xl bg-okay px-4 py-3 text-sm leading-snug text-okay-ink">
                {`Everyone in ${team?.name ?? (own ? ownSpace : 'the team')} will see everything about them: every catchup and how it felt, performance, reviews, meetings, journeys, actions and comments.`}
              </p>
            ) : null}
            {step === 'person' ? (
              <div
                key="person"
                ref={moved ? takeFocus : undefined}
                tabIndex={-1}
                className="flex flex-col gap-[18px] outline-none"
              >
                <PhotoField
                  id={id}
                  name={name}
                  colour={style.colour}
                  value={photo}
                  as={null}
                  onChange={setPhoto}
                />
                <Field label="Name">
                  {(fieldId) => (
                    <NameField
                      id={fieldId}
                      value={name}
                      people={people}
                      onType={setName}
                      onPick={(who) => {
                        setName(who.name);
                        setPicked(true);
                        setGiven({ ...given, email: who.email, team: who.team });
                      }}
                    />
                  )}
                </Field>
                <RoleField
                  value={given.title ?? ''}
                  onChange={(title) => setGiven({ ...given, title })}
                />
                <TeamField
                  value={asGiven.team}
                  teams={teams}
                  onChange={(name) => setGiven({ ...given, team: name })}
                />
                <Field label="Email, If You Want to Send Summaries">
                  {(fieldId) => (
                    <div className="relative">
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted"
                      >
                        <Icon.Mail />
                      </span>
                      <input
                        id={fieldId}
                        type="email"
                        autoComplete="off"
                        maxLength={254}
                        value={given.email ?? ''}
                        onChange={(e) => setGiven({ ...given, email: e.target.value })}
                        placeholder="name@example.com"
                        className={`${LINE_FIELD} !h-12 !pl-11`}
                      />
                    </div>
                  )}
                </Field>
                <Field label="Start With">
                  {(fieldId) => (
                    <>
                      <select
                        id={fieldId}
                        value={starterId}
                        onChange={(e) => {
                          setStarterId(e.target.value);
                          const { rhythm: _, ...rest } = given;
                          setGiven(rest);
                        }}
                        className={`${LINE_FIELD} cursor-pointer`}
                      >
                        {STARTERS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[13px] text-muted">{starter.description}</p>
                    </>
                  )}
                </Field>
                <div className="flex flex-col gap-2">
                  <p className="text-sm font-semibold text-ink">How Often Do You Catch Up?</p>
                  <Choice
                    label="How often do you catch up?"
                    options={RHYTHM_OPTIONS}
                    value={rhythm}
                    onChange={(next) => setGiven({ ...given, rhythm: next })}
                  />
                </div>
              </div>
            ) : (
              <div
                key="style"
                ref={takeFocus}
                tabIndex={-1}
                role="group"
                aria-label="Their Style"
                className="flex flex-col gap-5 outline-none"
              >
                <StylePicker
                  style={style}
                  onPick={(next) => setGiven({ ...given, style: { ...style, ...next } })}
                />
                <p className="text-[13px] text-muted">You can change this later from Style.</p>
              </div>
            )}
            {wrong ? <Wrong>{wrong}</Wrong> : null}
          </div>
          <footer
            className={`flex flex-wrap items-center gap-2.5 pt-1 pb-[max(1.625rem,env(safe-area-inset-bottom))] phone:mt-auto phone:pb-[calc(1.25rem+env(safe-area-inset-bottom))] ${SIDES}`}
          >
            <p className="flex min-w-48 flex-1 items-center gap-2 text-sm leading-snug text-body">
              <span aria-hidden className="shrink-0 text-good-ink">
                <Icon.Private />
              </span>
              <span>
                {here ? (
                  <>
                    Their records stay in this browser.{' '}
                    {accountUserId ? null : (
                      <a
                        href={authHrefWithReturn('/sign-in/', `/new${window.location.search}`)}
                        className="font-semibold whitespace-nowrap text-own-ink underline"
                      >
                        Sign in
                      </a>
                    )}
                    {accountUserId ? null : ' to keep them in your account.'}
                  </>
                ) : shared ? (
                  'Adding someone never tells them.'
                ) : (
                  'Kept in your own space. Adding someone never tells them.'
                )}
              </span>
            </p>
            {step === 'person' ? (
              <>
                <Press look="plain" onClick={leave} className="max-sm:order-1 max-sm:w-full">
                  Cancel
                </Press>
                <Press key="next" look="own" type="submit" className="max-sm:w-full">
                  Next
                </Press>
              </>
            ) : (
              <>
                <Press
                  look="plain"
                  onClick={() => go('person')}
                  disabled={busy}
                  className="max-sm:order-1 max-sm:w-full"
                >
                  Back
                </Press>
                <Press
                  key="create"
                  look="own"
                  type="submit"
                  disabled={busy}
                  className="max-sm:w-full"
                >
                  {busy ? <Spinner /> : <Icon.Plus />}
                  Create Person
                </Press>
              </>
            )}
          </footer>
        </form>
      </Dialog>
    </main>
  );
}
