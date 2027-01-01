'use client';

// The Custom Domain section (docs/specs/040-publishing/custom-domains.md "The panel" and "States"), offered to every
// owner, published or not: not set up on this deployment, Connect Domain disabled and said so; on Free, the Pro badge
// and Connect Domain greyed with why, "Part of Pro." and Upgrade (the account's Subscription settings); with Pro, Connect Domain opening its field in place; once
// added, its card: a status chip (Pending, Verifying, Active, Problem), the records to add as a table with Copy on
// each value, Copy Record and Check Again, read again every 30 seconds while the sheet is open and it is not Active.
import { lookUrl } from '@livesites/api-schema/site-visits';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Button, lucideGlyph, useCopiedFlash } from '@livesites/ui';
import { lucideCheck, lucideCopy, lucideGlobe } from '@liveworkspace/icons/lucide';
import { ProBadge } from '@liveworkspace/subscription-ui';
import type {
  DnsRecord,
  DomainState,
  DomainStatus,
  PublishStatus,
} from '@livesites/api-schema/publish';
import { addDomain, checkDomain, removeDomain } from './publish-client';
import {
  DOMAIN_HINT,
  DOMAIN_LABEL,
  checkedWords,
  recordLine,
  releaseWords,
  tidyHostname,
} from './publish-words';
import {
  ActionError,
  PanelHeading,
  Reveal,
  RowButton,
  StateChip,
  useNow,
  type ChipTone,
} from './publish-ui';
import { usePublishAction } from './usePublishAction';
import { PLACEHOLDER } from '../site/design/placeholder';

/** How often a domain that is not Live is checked while the sheet is open. */
export const DOMAIN_POLL_MS = 30_000;

const GlobeIcon = lucideGlyph(lucideGlobe, 18);
const CopyIcon = lucideGlyph(lucideCopy, 14);
const CheckIcon = lucideGlyph(lucideCheck, 14);

/** A domain state's chip: its word and colour (custom-domains.md "The panel"). */
export const DOMAIN_CHIP: Record<DomainState, { label: string; tone: ChipTone }> = {
  waiting_dns: { label: 'Pending', tone: 'warning' },
  issuing: { label: 'Verifying', tone: 'working' },
  live: { label: 'Active', tone: 'live' },
  dns_error: { label: 'Problem', tone: 'error' },
  certificate_error: { label: 'Problem', tone: 'error' },
};

const OFFER = 'Connect a domain you own, like www.example.com.';

export function CustomDomainSection({
  status,
  onUpgrade,
}: {
  status: PublishStatus;
  onUpgrade: () => void;
}) {
  const { available, included } = status.customDomains;
  const proNote = useId();
  // An Editor who is not the owner sees a connected domain's state and nothing else; a Participant's status names one
  // only once it is Live.
  if (!status.domain && !status.can.manage) return null;
  const free = included === false;
  return (
    <section aria-labelledby="publish-domain" className="flex flex-col gap-2.5">
      <PanelHeading
        id="publish-domain"
        aside={free ? <ProBadge form="outline" size="sm" label="Part of Pro" /> : null}
      >
        Custom Domain
      </PanelHeading>
      {status.domain ? (
        <DomainCard domain={status.domain} canManage={status.can.manage} />
      ) : !available ? (
        <Offer
          line={OFFER}
          note="Not switched on yet."
          action={
            <Button size="sm" variant="secondary" disabled>
              Connect Domain
            </Button>
          }
        />
      ) : free ? (
        // Visible and greyed with its reason, as Built With's "Pro can hide it. Upgrade" (Thomas, 2026-12-30, 1A).
        <Offer
          line={OFFER}
          noteId={proNote}
          note={
            <span className="flex items-center gap-1.5">
              <span>Part of Pro.</span>
              <button
                type="button"
                onClick={onUpgrade}
                className="cursor-pointer rounded font-medium text-brand-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-brand-300"
              >
                Upgrade
              </button>
            </span>
          }
          action={
            <Button size="sm" variant="secondary" disabled aria-describedby={proNote}>
              Connect Domain
            </Button>
          }
        />
      ) : (
        <AddDomain published={status.state === 'live'} />
      )}
    </section>
  );
}

/** The section's row before a domain is connected: a globe, what it does, and its one action. */
function Offer({
  line,
  note,
  noteId,
  action,
}: {
  line: string;
  note?: ReactNode;
  noteId?: string;
  action: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        <GlobeIcon aria-hidden />
      </span>
      <div className="min-w-0 flex-1 leading-snug">
        <p className="text-sm text-slate-700 dark:text-slate-200">{line}</p>
        {note ? (
          <div id={noteId} className="pt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {note}
          </div>
        ) : null}
      </div>
      {action}
    </div>
  );
}

function AddDomain({ published }: { published: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const action = usePublishAction();
  const hostname = tidyHostname(value);
  return (
    <div className="flex flex-col">
      <Reveal open={!open}>
        <Offer
          line={OFFER}
          note={published ? undefined : 'Publish the site first, then connect your domain.'}
          action={
            <Button
              size="sm"
              variant="secondary"
              disabled={!published}
              onClick={() => {
                action.clearError();
                setOpen(true);
              }}
            >
              Connect Domain
            </Button>
          }
        />
      </Reveal>
      <Reveal open={open}>
        <form
          className="flex flex-col gap-2.5 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700"
          onSubmit={(e) => {
            e.preventDefault();
            void action.run('add', (who, d) => addDomain(who, d, hostname));
          }}
        >
          <input
            id={id}
            value={value}
            autoFocus
            aria-label="Your Domain"
            aria-describedby={`${id}-hint`}
            placeholder="www.example.com"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            inputMode="url"
            onChange={(e) => setValue(e.target.value)}
            className={`h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 outline-none placeholder:font-normal ${PLACEHOLDER} focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100`}
          />
          <p id={`${id}-hint`} className="text-xs leading-snug text-slate-500 dark:text-slate-400">
            A subdomain such as www. You add one record where your domain’s DNS is managed; HTTPS is
            free and automatic.
          </p>
          {action.error ? <ActionError message={action.error.message} /> : null}
          <div className="flex gap-2">
            <Button size="sm" type="submit" busy={action.busy !== null} disabled={!hostname}>
              {action.busy ? 'Connecting' : 'Connect'}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </Reveal>
    </div>
  );
}

function DomainCard({ domain, canManage }: { domain: DomainStatus; canManage: boolean }) {
  const action = usePublishAction();
  const { copied, flash } = useCopiedFlash();
  const [removing, setRemoving] = useState(false);
  const now = useNow(15_000);
  const chip = DOMAIN_CHIP[domain.state];
  const live = domain.state === 'live';
  const problem = chip.tone === 'error';
  const run = action.run;

  // Not Live: check again every 30 seconds while the sheet is open, and keep "checked 2 minutes ago" true.
  useEffect(() => {
    if (live) return;
    const poll = window.setInterval(() => {
      void run('poll', checkDomain);
    }, DOMAIN_POLL_MS);
    return () => window.clearInterval(poll);
  }, [live, run]);

  const checked = checkedWords(domain.checkedAt, now);
  const release = live || !canManage ? '' : releaseWords(domain.releasesAt, now);
  const label = !live
    ? domain.detail || DOMAIN_LABEL[domain.state]
    : canManage
      ? DOMAIN_LABEL.live
      : 'Live · custom domain';
  const copyRecords = () => {
    const text = domain.records.map(recordLine).join('\n');
    void navigator.clipboard?.writeText(text).then(
      () => flash(),
      () => {},
    );
  };
  return (
    <div
      data-domain-state={domain.state}
      className="flex flex-col rounded-xl border border-slate-200 p-3.5 dark:border-slate-700"
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1 leading-snug">
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
              {domain.hostname}
            </p>
            <StateChip tone={chip.tone}>{chip.label}</StateChip>
          </div>
          <p
            className={`pt-0.5 text-[13px] ${problem ? 'text-red-700 dark:text-red-300' : 'text-slate-600 dark:text-slate-400'}`}
          >
            {label}
            {checked && !live ? ` · ${checked}` : ''}
          </p>
          {release ? (
            <p
              data-domain-release
              className="pt-0.5 text-[13px] text-slate-600 dark:text-slate-400"
            >
              {release}
            </p>
          ) : null}
        </div>
        {live ? (
          <a
            href={lookUrl(`https://${domain.hostname}`)}
            target="_blank"
            rel="noopener"
            className="text-sm font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
          >
            Open
          </a>
        ) : null}
      </div>
      {canManage && !live && domain.records.length > 0 ? (
        <div className="pt-3">
          <table className="w-full table-fixed overflow-hidden rounded-lg bg-slate-50 text-left font-mono text-[12.5px] leading-relaxed text-slate-800 ring-1 ring-slate-200 ring-inset dark:bg-slate-800/60 dark:text-slate-100 dark:ring-slate-700">
            <caption className="sr-only">The DNS record to add</caption>
            <thead>
              <tr className="font-sans text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                <th scope="col" className="w-[19%] px-3 pt-2.5 pb-1">
                  Type
                </th>
                <th scope="col" className="w-[27%] px-3 pt-2.5 pb-1">
                  Name
                </th>
                <th scope="col" className="px-3 pt-2.5 pb-1">
                  Value
                </th>
              </tr>
            </thead>
            <tbody>
              {domain.records.map((r) => (
                <RecordRow key={`${r.type}-${r.name}`} record={r} />
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {canManage && !live ? (
        <p className="pt-3 text-[13px] leading-snug text-slate-600 dark:text-slate-400">
          {DOMAIN_HINT[domain.state]}
        </p>
      ) : null}
      {action.error && action.error.key !== 'poll' ? (
        <ActionError message={action.error.message} className="pt-2" />
      ) : null}
      <span className="sr-only" aria-live="polite">
        {copied ? 'Record copied' : action.busy === 'check' ? 'Checking' : ''}
      </span>
      <Reveal open={removing}>
        <div className="pt-3">
          <div className="flex flex-col gap-2.5 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="text-sm text-slate-700 dark:text-slate-200">
              Remove {domain.hostname}? The site goes back to its free address, and the domain stops
              showing it.
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                busy={action.busy === 'remove'}
                onClick={() => void action.run('remove', removeDomain)}
              >
                {action.busy === 'remove' ? 'Removing' : 'Remove Domain'}
              </Button>
              <Button size="sm" onClick={() => setRemoving(false)}>
                Keep It
              </Button>
            </div>
          </div>
        </div>
      </Reveal>
      {canManage && !removing ? (
        <div className="flex flex-wrap items-center gap-2 pt-3">
          {!live && domain.records.length > 0 ? (
            <Button size="sm" variant="secondary" onClick={copyRecords}>
              {copied ? 'Copied' : domain.records.length > 1 ? 'Copy Records' : 'Copy Record'}
            </Button>
          ) : null}
          {!live ? (
            <Button
              size="sm"
              variant="secondary"
              busy={action.busy === 'check'}
              disabled={action.busy !== null && action.busy !== 'check'}
              onClick={() => void action.run('check', checkDomain)}
            >
              {action.busy === 'check' ? 'Checking' : 'Check Again'}
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setRemoving(true)}>
            Remove
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** One record to add, its value with its own Copy. */
function RecordRow({ record }: { record: DnsRecord }) {
  const { copied, flash } = useCopiedFlash();
  const copy = () => {
    void navigator.clipboard?.writeText(record.value).then(
      () => flash(),
      () => {},
    );
  };
  return (
    <tr className="align-top">
      <td className="px-3 pb-2.5 font-semibold">{record.type}</td>
      <td className="px-3 pb-2.5 font-semibold break-all">{record.name}</td>
      <td className="pb-1.5 pl-3 pr-1">
        <div className="flex items-start gap-1">
          <span className="min-w-0 flex-1 pt-px font-semibold break-all">{record.value}</span>
          <RowButton
            label={copied ? 'Copied' : `Copy ${record.type} Value`}
            onClick={copy}
            size="sm"
          >
            {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
          </RowButton>
        </div>
      </td>
    </tr>
  );
}
