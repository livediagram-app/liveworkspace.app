'use client';

// Restrict Members (liveworkspace/docs/specs/003-accounts/organisations.md "Restrict Members", owner 2026-12-12): an
// organisation's admins name the email domains a person must have to join any of its teams. Off by default; turning
// it on shows the domains, added one at a time and each removable. People already in stay, and the People tab marks
// anyone outside the domains.

import { useId, useState, type KeyboardEvent } from 'react';
import { isComposingKey, Switch } from '@liveworkspace/ui';
import { settingsHeroArt } from '@liveworkspace/ui/dialog-hero-art/settings';
import { useOptionalExplorer } from '../explorer/context';
import { useTeams } from '../teams/context';
import { teamErrorMessage } from '../data/teams';
import { TEAM_FIELD } from '../teams/TeamFormDialog';
import { MUTED } from '../ui/classes';
import { ShieldIcon } from '../ui/icons';
import { FormDialog } from './OrganisationDialogs';

const MAX = 20;

/** A domain as the server keeps it ("@JustEat.com" is "justeat.com"), or null when it isn't one. */
export function domainInput(raw: string): string | null {
  const d = raw.trim().toLowerCase().replace(/^@+/, '').replace(/\.$/, '');
  return /^(?!-)[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})+$/.test(d) ? d : null;
}

export function RestrictMembersDialog({
  organisation,
  onClose,
  onDone,
}: {
  organisation: { id: string; name: string; domains?: string[] };
  onClose: () => void;
  onDone: () => void;
}) {
  const { host } = useTeams();
  const onWorkspace = useOptionalExplorer()?.onWorkspace;
  const had = organisation.domains ?? [];
  const [on, setOn] = useState(had.length > 0);
  const [domains, setDomains] = useState<string[]>(had);
  const [draft, setDraft] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useId();

  const add = () => {
    if (!draft.trim()) return true;
    const d = domainInput(draft);
    if (!d) {
      setProblem(`“${draft.trim()}” isn’t an email domain. Use one like example.com.`);
      return false;
    }
    if (!domains.includes(d)) {
      if (domains.length >= MAX) {
        setProblem(`An organisation keeps ${MAX} domains at most.`);
        return false;
      }
      setDomains((list) => [...list, d]);
    }
    setDraft('');
    setProblem(null);
    return true;
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    // A word an input method is still composing keeps its Enter.
    if (isComposingKey(e)) return;
    if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
      e.preventDefault();
      add();
    }
  };
  const next = on ? domains : [];
  const same = next.length === had.length && next.every((d) => had.includes(d));
  const save = async () => {
    if (on && !add()) return;
    const list = on ? (draft.trim() ? [...domains, domainInput(draft)!] : domains) : [];
    if (on && list.length === 0) return setProblem('Add at least one domain, or turn it off.');
    if (!host?.setOrganisationDomains) return;
    setBusy(true);
    setError(null);
    const result = await host.setOrganisationDomains(organisation.id, [...new Set(list)]);
    setBusy(false);
    if (!result.ok) return setError(teamErrorMessage(result.error));
    onWorkspace?.(list.length > 0 ? 'Organisation.Restricted' : 'Organisation.Unrestricted');
    onDone();
    onClose();
  };

  return (
    <FormDialog
      art={settingsHeroArt}
      title="Restrict Members"
      subtitle={`Only people with a company address can join ${organisation.name}’s teams.`}
      submit={busy ? 'Saving…' : 'Save'}
      busy={busy}
      disabled={same && !draft.trim()}
      error={error}
      onClose={onClose}
      onSubmit={() => void save()}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-900/40">
          <span
            aria-hidden
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30"
          >
            <ShieldIcon />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
              Restrict to Email Domains
            </span>
            <span className={`text-[12.5px] leading-[18px] ${MUTED}`}>
              Invitations, join links and requests to join only work for these addresses.
            </span>
          </span>
          <Switch label="Restrict to Email Domains" checked={on} onChange={setOn} />
        </div>
        {/* Shown once it is on, sliding in (progressive disclosure). */}
        <div
          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${on ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
        >
          <div className="min-h-0 overflow-hidden" inert={!on}>
            <label
              htmlFor={field}
              className="text-[13px] font-semibold text-slate-800 dark:text-slate-200"
            >
              Allowed Domains
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id={field}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setProblem(null);
                }}
                onKeyDown={onKey}
                placeholder="example.com"
                autoComplete="off"
                aria-invalid={problem ? true : undefined}
                className={`${TEAM_FIELD} flex-1`}
              />
              <button
                type="button"
                onClick={add}
                disabled={!draft.trim()}
                className="h-10 shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                Add
              </button>
            </div>
            {problem ? (
              <p role="alert" className="m-0 mt-1.5 text-xs text-red-600 dark:text-red-400">
                {problem}
              </p>
            ) : null}
            {domains.length > 0 ? (
              <ul
                className="m-0 mt-3 flex list-none flex-wrap gap-1.5 p-0"
                aria-label="Allowed domains"
              >
                {domains.map((d) => (
                  <li
                    key={d}
                    className="inline-flex h-7 max-w-full items-center gap-1 rounded-full bg-brand-50 pl-3 pr-1 text-[12.5px] font-medium text-brand-800 ring-1 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-100 dark:ring-brand-500/30"
                  >
                    <span className="text-optical-line truncate">@{d}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${d}`}
                      onClick={() => setDomains((list) => list.filter((x) => x !== d))}
                      className="inline-flex size-5 cursor-pointer items-center justify-center rounded-full text-brand-700 transition hover:bg-brand-100 dark:text-brand-200 dark:hover:bg-brand-500/25"
                    >
                      <span aria-hidden className="text-optical-centre">
                        ×
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className={`m-0 mt-3 text-[12.5px] leading-[18px] ${MUTED}`}>
              People already in stay. The People tab marks anyone outside these domains.
            </p>
          </div>
        </div>
      </div>
    </FormDialog>
  );
}
