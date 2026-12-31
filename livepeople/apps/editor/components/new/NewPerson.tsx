'use client';

// Adding someone (livepeople/docs/specs/007-editor/screens.md "New Person").
import { ctaSourceFromSearch } from '@livepeople/api-schema';
import { readFile, type PersonDetails, type PersonFile, type Rhythm } from '@livepeople/people';
import { BLANK_STARTER, startedFrom, STARTERS, starterOf } from '@livepeople/templates';
import { Spinner } from '@liveworkspace/ui';
import { authHrefWithReturn } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { explorerHref } from '@liveworkspace/workbench/lib/explorer-href';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { ApiError } from '@/lib/api/core';
import { useTokenTeams } from '@/lib/explorer-host';
import { createKept, createPerson } from '@/lib/person/client';
import { track } from '@/lib/telemetry';
import { LINE_FIELD, Press } from '../person/bits';
import { RHYTHM_OPTIONS } from '../person/DetailsDialog';
import { Choice, Field } from '../person/Form';
import * as Icon from '../person/icons';
import { MoodRibbon } from '../person/MoodRibbon';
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

const FILE_MAX = 10_000_000;

const PLACES: Readonly<Record<string, string>> = {
  team_forbidden: 'You’re no longer in that team. Open New Person from your own space instead.',
  folder_not_found: 'That folder is gone, or isn’t yours.',
  folder_scope_mismatch: 'That folder is in a different space.',
};
const failedWords = (err: unknown) =>
  (err instanceof ApiError && err.code && PLACES[err.code]) ||
  'That didn’t save. Check your connection and try again.';

export default function NewPerson() {
  const titleId = useId();
  const picker = useRef<HTMLInputElement>(null);
  const [asked] = useState(() => new URLSearchParams(window.location.search));
  const { accountUserId, accountDisplayName, authLoaded } = useAccountBootstrap();
  const teams = useTokenTeams(!!accountUserId);
  const people = usePeople(accountUserId ?? null, teams);
  const [starterId, setStarterId] = useState(
    () => starterOf(asked.get('template'))?.id ?? BLANK_STARTER,
  );
  const [name, setName] = useState(() => (asked.get('q') ?? '').slice(0, 120));
  const [given, setGiven] = useState<Partial<PersonDetails>>({});
  const [file, setFile] = useState<PersonFile | null>(null);
  const [id] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);

  const starter = starterOf(starterId)!;
  const teamId = asked.get('team');
  const team = teams.find((t) => t.id === teamId);
  const here = !accountUserId || asked.get('offline') !== null;
  const rhythm: Rhythm = given.rhythm ?? starter.rhythm;
  const leave = () => window.location.assign(explorerHref(''));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const typed = name.trim();
    if (!typed) return setWrong('Give them a name first.');
    setBusy(true);
    setWrong(null);
    const who = { id: accountUserId ?? '', name: accountDisplayName ?? '' };
    const ask = {
      file: file ? { ...file, name: typed } : startedFrom(starter, typed, given),
      folderId: asked.get('folder'),
      teamId,
    };
    try {
      const made = here ? await createKept(who, ask) : await createPerson(who, ask, id);
      track(
        'Person',
        'Created',
        file
          ? 'File'
          : given.team !== undefined
            ? 'Team'
            : starterId === BLANK_STARTER
              ? 'Blank'
              : 'Typed',
      );
      const source = ctaSourceFromSearch(window.location.search);
      if (source) track('Cta', 'Created', source);
      window.location.replace(`/person/${encodeURIComponent(made)}`);
    } catch (err) {
      setWrong(failedWords(err));
      setBusy(false);
    }
  };

  const open = async (picked: File | undefined) => {
    if (!picked) return;
    if (picked.size > FILE_MAX) return setWrong('That file is larger than 10 MB.');
    const read = readFile(await picked.text());
    if (!read) return setWrong('That isn’t a livepeople file we can open.');
    setWrong(null);
    setFile(read);
    setName(read.name);
  };

  if (!authLoaded) {
    return (
      <div className="flex h-dvh items-center justify-center bg-page" aria-busy="true">
        <Spinner />
      </div>
    );
  }
  return (
    <main data-person-backdrop="dots" className="h-dvh">
      <Dialog
        open
        onClose={leave}
        titleId={titleId}
        size="xl"
        initialFocus="container"
        className="!max-w-[600px]"
      >
        <form onSubmit={(e) => void save(e)} noValidate className="flex min-h-0 flex-col">
          <header className="person-banner relative h-[124px] shrink-0 overflow-hidden max-sm:h-24">
            <MoodRibbon points={RIBBON} height={124} />
            <h1
              id={titleId}
              className="absolute bottom-5 left-[30px] text-[28px] leading-tight font-bold tracking-[-0.8px] text-white max-sm:left-5"
            >
              New Person
            </h1>
          </header>
          <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-[30px] py-6 max-sm:px-5">
            <Field label="Name">
              {(fieldId) => (
                <NameField
                  id={fieldId}
                  value={name}
                  people={file ? [] : people}
                  onType={setName}
                  onPick={(who) => {
                    setName(who.name);
                    setGiven({ ...given, email: who.email, team: who.team });
                  }}
                />
              )}
            </Field>
            {file ? (
              <div className="flex items-center gap-3 rounded-xl bg-inner px-4 py-3 text-sm text-body">
                <p className="flex-1">
                  {`Everything in the file comes with them: ${file.records.length} ${file.records.length === 1 ? 'record' : 'records'} and ${file.reviews.length} ${file.reviews.length === 1 ? 'review' : 'reviews'}.`}
                </p>
                <Press look="text" onClick={() => setFile(null)}>
                  Start Fresh
                </Press>
              </div>
            ) : (
              <>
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
                <div className="flex flex-col gap-2">
                  <p className="text-sm font-semibold text-ink">How Often Do You Catch Up?</p>
                  <Choice
                    label="How often do you catch up?"
                    options={RHYTHM_OPTIONS}
                    value={rhythm}
                    onChange={(next) => setGiven({ ...given, rhythm: next })}
                  />
                </div>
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
              </>
            )}
            {wrong ? (
              <p role="alert" className="text-sm font-medium text-bad-ink">
                {wrong}
              </p>
            ) : null}
            {teamId && !here ? (
              <p className="rounded-xl bg-okay px-4 py-3 text-sm leading-snug text-okay-ink">
                {`Everyone in ${team?.name ?? 'the team'} will see everything about them: every catchup and how it felt, performance, reviews and comments.`}
              </p>
            ) : null}
          </div>
          <footer className="flex flex-wrap items-center gap-2.5 px-[30px] pt-1 pb-[max(1.625rem,env(safe-area-inset-bottom))] max-sm:px-5">
            <p className="flex min-w-48 flex-1 items-center gap-2 text-sm leading-snug text-body">
              <span aria-hidden className="shrink-0 text-good-ink">
                <Icon.Private />
              </span>
              <span>
                {here ? (
                  <>
                    Kept only in this browser.{' '}
                    {accountUserId ? null : (
                      <a
                        href={authHrefWithReturn('/sign-in/', `/new${window.location.search}`)}
                        className="font-semibold text-own-ink underline"
                      >
                        Sign in
                      </a>
                    )}
                    {accountUserId ? null : ' to keep them in your account.'}
                  </>
                ) : teamId ? (
                  'Adding someone never tells them.'
                ) : (
                  'Private to you. Adding someone never tells them.'
                )}
              </span>
            </p>
            <Press look="plain" onClick={leave} className="max-sm:order-1 max-sm:w-full">
              Cancel
            </Press>
            <Press look="own" type="submit" disabled={busy} className="max-sm:w-full">
              {busy ? <Spinner /> : <Icon.Plus />}
              Create Person
            </Press>
          </footer>
          {file ? null : (
            <div className="border-t border-edge px-[30px] py-2.5 text-center max-sm:px-5">
              <input
                ref={picker}
                type="file"
                accept=".livepeople,application/json"
                className="hidden"
                onChange={(e) => {
                  void open(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <Press look="text" onClick={() => picker.current?.click()}>
                Open a livepeople File Instead
              </Press>
            </div>
          )}
        </form>
      </Dialog>
    </main>
  );
}
