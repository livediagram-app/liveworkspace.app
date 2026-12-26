'use client';

// Merge Organisations (liveworkspace/docs/specs/003-accounts/organisations.md "Merging organisations", owner's design,
// Option 1, Work Tracker 1837): the organisation to merge and this one as full-width rows, Merge above Into, joined by
// a down arrow, so neither name is ever cut off. Merge is a picker (a select-only combobox: the button keeps focus and
// its list follows the arrow keys) of every other organisation the person runs, each with its logo, full name and its
// teams and people; with one to merge it is a plain row. The counts come from one read as the dialog opens.

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { billingErrorMessage, proOn, useBilling } from '@liveworkspace/subscription-ui';
import { organisationHeroArt } from '@liveworkspace/ui/dialog-hero-art/organisation';
import { teamErrorMessage, type MergeChoice, type TeamsHost } from '../data/teams';
import { useTeams } from '../teams/context';
import { LazyOrganisationPicture } from '../teams/lazy-team-logo';
import { SPACE_TONE } from '../teams/SpaceBadge';
import { initialsOf } from '../teams/team-details';
import {
  ArrowDownIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  InboxIcon,
  OrganisationIcon,
  ShieldIcon,
  SparkleIcon,
  TeamIcon,
} from '../ui/icons';
import { useToast } from '../ui/Toasts';
import { FormDialog } from './OrganisationDialogs';

const LABEL = 'text-xs font-medium text-slate-700 dark:text-slate-300';

type Counts = { teams: number; people: number };

/** "4 teams · 23 people", "1 team · 1 person". */
export function teamsAndPeople({ teams, people }: Counts): string {
  return `${teams} ${teams === 1 ? 'team' : 'teams'} · ${people} ${people === 1 ? 'person' : 'people'}`;
}

/** The other organisations' counts by id, read once as the dialog opens: undefined while it reads, null when it
 *  can't (no such read, or it failed), so the rows show their names alone. */
function useMergeCounts(
  host: TeamsHost | null,
  organisationId: string,
  wanted: boolean,
): ReadonlyMap<string, MergeChoice> | null | undefined {
  const read = wanted ? host?.mergeChoices : undefined;
  // What the read answered, and for which organisation: a list that arrives after the dialog opens still reads.
  const [answer, setAnswer] = useState<{
    for: string;
    counts: ReadonlyMap<string, MergeChoice> | null;
  } | null>(null);
  useEffect(() => {
    if (!read) return;
    const controller = new AbortController();
    read(organisationId, controller.signal).then(
      (choices) =>
        setAnswer({ for: organisationId, counts: new Map(choices.map((c) => [c.id, c])) }),
      () => {
        if (!controller.signal.aborted) setAnswer({ for: organisationId, counts: null });
      },
    );
    return () => controller.abort();
  }, [read, organisationId]);
  if (!read) return null;
  return answer?.for === organisationId ? answer.counts : undefined;
}

/** An organisation's 40 px logo, else its initials on the organisation's tile. */
function OrganisationTile({ id, name }: { id: string; name: string }) {
  return (
    <LazyOrganisationPicture
      organisationId={id}
      size={40}
      fallback={
        <span
          aria-hidden
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-[13px] font-bold text-white ${SPACE_TONE.organisation}`}
        >
          {initialsOf(name)}
        </span>
      }
    />
  );
}

/** A row's face: the tile, the full name (wrapping, never cut) and its counts, a quiet bar while they load. */
function OrganisationFace({
  id,
  name,
  counts,
  textId,
}: {
  id: string;
  name: string;
  /** undefined: still reading; null: none to show. */
  counts: Counts | null | undefined;
  textId?: string;
}) {
  return (
    <>
      <OrganisationTile id={id} name={name} />
      <span id={textId} className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
        <bdi className="text-sm font-semibold leading-[1.35] text-slate-900 [overflow-wrap:anywhere] dark:text-slate-100">
          {name}
        </bdi>
        {counts === undefined ? (
          <span
            aria-hidden
            data-merge-counts-loading=""
            className="my-px h-3.5 w-28 rounded bg-slate-200/70 motion-safe:animate-pulse dark:bg-slate-700"
          />
        ) : counts ? (
          <span className="text-xs leading-4 text-slate-500 dark:text-slate-400">
            {teamsAndPeople(counts)}
          </span>
        ) : null}
      </span>
    </>
  );
}

/** The note on a row's label: the one closing (rose), the one kept (green). */
function RowTag({
  id,
  tone,
  children,
}: {
  id?: string;
  tone: 'closes' | 'keeps';
  children: ReactNode;
}) {
  return (
    <span
      id={id}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full py-0.5 pl-1.5 pr-2 text-[11px] font-semibold leading-4 ring-1 ring-inset ${
        tone === 'closes'
          ? 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/35'
          : 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/35'
      }`}
    >
      {tone === 'closes' ? <CloseIcon size={12} /> : <CheckIcon size={12} />}
      <span className="text-optical-line">{children}</span>
    </span>
  );
}

const ROW = 'flex w-full items-center gap-3 rounded-[10px] border p-3';
const FIELD = 'bg-white dark:bg-slate-800';

/** The organisation to merge: a full-width picker opening a list of every choice (arrow keys, Home and End, Enter or
 *  Space to choose, Escape or Tab to close, the dialog staying open). */
function MergePicker({
  choices,
  value,
  counts,
  labelledBy,
  onChange,
}: {
  choices: { id: string; name: string }[];
  value: string;
  counts: (id: string) => Counts | null | undefined;
  /** The row's label and its Closes after tag, read before the chosen organisation. */
  labelledBy: [string, string];
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();
  const valueId = useId();
  const optionId = (index: number) => `${listId}-${index}`;
  const chosen = choices.find((o) => o.id === value) ?? choices[0]!;
  const selected = Math.max(
    0,
    choices.findIndex((o) => o.id === chosen.id),
  );

  const show = () => {
    setActive(selected);
    setOpen(true);
  };
  const choose = (index: number) => {
    const picked = choices[index];
    if (picked) onChange(picked.id);
    setOpen(false);
  };

  // A press anywhere outside closes it, choosing nothing. Heard in the capture phase: the dialog stops a press
  // inside it from bubbling (its backdrop's own close), so a press on its title or text never reached the document.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
  }, [open]);

  // The active option stays in sight in a long list.
  useEffect(() => {
    if (!open) return;
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active]);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = choices.length - 1;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    const step: Record<string, number> = {
      ArrowDown: Math.min(last, active + 1),
      ArrowUp: Math.max(0, active - 1),
      Home: 0,
      End: last,
      PageDown: Math.min(last, active + 5),
      PageUp: Math.max(0, active - 5),
    };
    if (e.key in step) {
      e.preventDefault();
      setActive(step[e.key]!);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choose(active);
    } else if (e.key === 'Escape') {
      // The list closes; the dialog stays.
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? optionId(active) : undefined}
        aria-labelledby={`${labelledBy[0]} ${valueId} ${labelledBy[1]}`}
        data-merge-picker=""
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        className={`${ROW} ${FIELD} cursor-pointer transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
          open
            ? 'border-slate-400 ring-[3px] ring-slate-500/15 dark:border-slate-500 dark:ring-slate-400/25'
            : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-500'
        }`}
      >
        <OrganisationFace
          id={chosen.id}
          name={chosen.name}
          counts={counts(chosen.id)}
          textId={valueId}
        />
        <ChevronDownIcon
          size={18}
          className={`shrink-0 text-slate-500 transition-transform motion-reduce:transition-none dark:text-slate-400 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open ? (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label="Organisations you run"
          className="absolute inset-x-0 top-[calc(100%+6px)] z-10 m-0 flex max-h-72 list-none flex-col gap-0.5 overflow-y-auto overscroll-contain rounded-xl bg-white p-1 shadow-lg shadow-slate-900/15 ring-1 ring-slate-200 dark:bg-slate-900 dark:shadow-black/50 dark:ring-slate-700"
        >
          {choices.map((o, index) => {
            const on = o.id === chosen.id;
            return (
              <li
                key={o.id}
                id={optionId(index)}
                role="option"
                aria-selected={on}
                data-index={index}
                data-merge-choice={o.id}
                // The button keeps focus, so the keys still reach it.
                onMouseDown={(e) => e.preventDefault()}
                onPointerMove={() => setActive(index)}
                onClick={() => choose(index)}
                className={`flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 ${
                  index === active ? 'bg-slate-100 dark:bg-slate-800' : ''
                }`}
              >
                <OrganisationFace id={o.id} name={o.name} counts={counts(o.id)} />
                <span className="flex w-[18px] shrink-0 text-slate-900 dark:text-slate-100">
                  {on ? <CheckIcon size={18} /> : null}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

// Accounts' refusals of a merge that say it changed nothing.
const NOT_MERGED: ReadonlySet<string> = new Set([
  'organisation_team_limit',
  'not_found',
  'admin_only',
  'merge_invalid',
  'rate_limited',
]);

/** Another organisation you run is absorbed into this one: its teams, admins, requests and billing move. Refused
 *  while both pay, so nobody pays twice. */
export function MergeDialog({
  organisation,
  into,
  onClose,
  onDone,
}: {
  organisation: { id: string; name: string };
  /** This organisation's teams and people, from its page. */
  into?: Counts;
  onClose: () => void;
  onDone: () => void;
}) {
  const { host, organisations } = useTeams();
  const billing = useBilling();
  const toast = useToast();
  const choices = organisations.filter((o) => o.role === 'admin' && o.id !== organisation.id);
  const [from, setFrom] = useState('');
  // The one chosen, else the first: the list may arrive after the dialog opens.
  const picked = choices.find((o) => o.id === from) ?? choices[0];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const counts = useMergeCounts(host, organisation.id, choices.length > 0);
  const countsOf = (id: string) => (counts === undefined ? undefined : (counts?.get(id) ?? null));
  const labelId = useId();
  const closesId = useId();
  const merge = async () => {
    if (!host?.mergeOrganisations || !picked) return;
    const fromId = picked.id;
    setBusy(true);
    setError(null);
    // Billing first, where Pro is on: checked, then moved, so the teams never move without what pays for them.
    const pays = proOn() ? billing?.organisations : undefined;
    let moved = false;
    if (pays) {
      try {
        await pays.organisationMerge(fromId, organisation.id, true);
        moved = (await pays.organisationMerge(fromId, organisation.id)).moves;
      } catch (failure) {
        setBusy(false);
        return setError(billingErrorMessage(failure));
      }
    }
    const result = await host.mergeOrganisations(organisation.id, fromId);
    // Refused outright, the teams stayed: what pays for them goes back to them. With no answer the merge may have
    // happened, and pressing Merge again finishes it, so the billing stays where it is.
    if (!result.ok && moved && NOT_MERGED.has(result.error)) {
      await pays?.organisationMerge(organisation.id, fromId).catch(() => undefined);
    }
    setBusy(false);
    if (!result.ok) return setError(teamErrorMessage(result.error));
    toast.show(`${picked.name} is part of ${organisation.name} now.`, { tone: 'success' });
    onDone();
    onClose();
  };
  const none = !picked;
  return (
    <FormDialog
      art={organisationHeroArt}
      title="Merge Organisations"
      subtitle="Bring another organisation you run into this one."
      submit={none ? 'Close' : busy ? 'Merging…' : 'Merge'}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={() => (none ? onClose() : void merge())}
    >
      {none ? (
        <div className="flex flex-col items-center gap-2 rounded-xl bg-slate-50 px-4 py-6 text-center ring-1 ring-slate-200 dark:bg-slate-800/40 dark:ring-slate-700">
          <span
            aria-hidden
            className="flex size-11 items-center justify-center rounded-xl bg-white text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700"
          >
            <OrganisationIcon size={20} />
          </span>
          <p className="m-0 text-sm font-semibold text-slate-900 dark:text-slate-100">
            You don’t run another organisation
          </p>
          <p className="m-0 max-w-xs text-xs leading-[17px] text-slate-500 dark:text-slate-400">
            Merging needs an admin of both. Ask the other organisation’s admins to make you one,
            then come back here.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-1.5" data-merge-row="from">
            <div className="flex items-center justify-between gap-2">
              <span id={labelId} className={LABEL}>
                Merge
              </span>
              <RowTag id={closesId} tone="closes">
                Closes after
              </RowTag>
            </div>
            {choices.length > 1 ? (
              <MergePicker
                choices={choices}
                value={picked.id}
                counts={countsOf}
                labelledBy={[labelId, closesId]}
                onChange={setFrom}
              />
            ) : (
              <div className={`${ROW} ${FIELD} border-slate-200 dark:border-slate-700`}>
                <OrganisationFace id={picked.id} name={picked.name} counts={countsOf(picked.id)} />
              </div>
            )}
          </div>
          <div aria-hidden className="-my-2 flex justify-center">
            <span className="flex size-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <ArrowDownIcon size={16} />
            </span>
          </div>
          <div className="flex flex-col gap-1.5" data-merge-row="into">
            <div className="flex items-center justify-between gap-2">
              <span className={LABEL}>Into</span>
              <RowTag tone="keeps">Keeps its name</RowTag>
            </div>
            <div
              className={`${ROW} border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50`}
            >
              <OrganisationFace
                id={organisation.id}
                name={organisation.name}
                counts={into ?? null}
              />
            </div>
          </div>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {[
              { icon: TeamIcon, words: 'Every team moves, with its people and files.' },
              { icon: ShieldIcon, words: 'Its admins become admins here.' },
              { icon: InboxIcon, words: 'Requests waiting move across.' },
              {
                icon: SparkleIcon,
                words: 'Its billing moves too. Both can’t pay for Pro: cancel one first.',
              },
            ].map(({ icon: Icon, words }) => (
              <li
                key={words}
                className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300"
              >
                <span
                  aria-hidden
                  className="flex size-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                >
                  <Icon size={13} />
                </span>
                {words}
              </li>
            ))}
          </ul>
          <p className="m-0 text-xs leading-normal text-slate-500 dark:text-slate-400">
            <bdi className="font-semibold text-slate-900 dark:text-slate-100">{picked.name}</bdi>{' '}
            then closes, and this can’t be undone.
          </p>
        </>
      )}
    </FormDialog>
  );
}
