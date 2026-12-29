'use client';

// The custom domain (docs/specs/040-publishing/custom-domains.md "The panel" and "States"): on Free, what Pro adds;
// with Pro, a field to add one; once added, its state (Waiting for DNS, Issuing Certificate, Live, or an error), the
// record to add as a table, Copy Record and Check Again, read again every 30 seconds while the sheet is open and the
// domain is not Live.
import { useEffect, useId, useState } from 'react';
import { Button, useCopiedFlash } from '@livesites/ui';
import type { DomainState, DomainStatus, PublishStatus } from '@livesites/api-schema/publish';
import { addDomain, checkDomain, removeDomain } from './publish-client';
import { DOMAIN_HINT, DOMAIN_LABEL, checkedWords, recordLine, tidyHostname } from './publish-words';
import { StateDot, useNow, type DotTone } from './publish-ui';
import { usePublishAction } from './usePublishAction';

/** How often a domain that is not Live is checked while the sheet is open. */
export const DOMAIN_POLL_MS = 30_000;

const TONE: Record<DomainState, DotTone> = {
  waiting_dns: 'waiting',
  issuing: 'working',
  live: 'live',
  dns_error: 'error',
  certificate_error: 'error',
};

const BOX: Record<DotTone, string> = {
  waiting:
    'border-amber-300 bg-amber-50 dark:border-amber-700/70 dark:bg-amber-950/30 [--ink:var(--color-amber-900)] dark:[--ink:var(--color-amber-200)]',
  working:
    'border-brand-200 bg-brand-50 dark:border-brand-800 dark:bg-brand-950/30 [--ink:var(--color-brand-900)] dark:[--ink:var(--color-brand-200)]',
  live: 'border-slate-200 dark:border-slate-700 [--ink:var(--color-slate-600)] dark:[--ink:var(--color-slate-400)]',
  error:
    'border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/30 [--ink:var(--color-red-800)] dark:[--ink:var(--color-red-200)]',
  idle: 'border-slate-200 dark:border-slate-700 [--ink:var(--color-slate-600)] dark:[--ink:var(--color-slate-400)]',
};

export function CustomDomainRow({
  status,
  onUpgrade,
}: {
  status: PublishStatus;
  onUpgrade: () => void;
}) {
  const { available, included } = status.customDomains;
  if (!available) return null;
  if (status.domain) return <DomainCard domain={status.domain} canManage={status.can.manage} />;
  if (!status.can.manage) return null;
  if (included === false) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 p-3 dark:border-slate-600">
        <div className="min-w-0 flex-1 leading-snug">
          <p className="font-semibold text-slate-900 dark:text-slate-100">Your Own Domain</p>
          <p className="text-[13px] text-slate-600 dark:text-slate-400">
            Put this site at www.yourname.com with Pro.
          </p>
        </div>
        <Button size="xs" variant="secondary" onClick={onUpgrade}>
          See Pro
        </Button>
      </div>
    );
  }
  return <AddDomain disabled={status.state !== 'live'} />;
}

function AddDomain({ disabled }: { disabled: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const action = usePublishAction();
  if (!open) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 p-3 dark:border-slate-600">
        <p className="min-w-0 flex-1 text-[13px] leading-snug text-slate-600 dark:text-slate-400">
          {disabled
            ? 'Publish the site, then connect a domain you own.'
            : 'Connect a domain you own, like www.example.com.'}
        </p>
        <Button size="xs" variant="secondary" disabled={disabled} onClick={() => setOpen(true)}>
          Add Domain
        </Button>
      </div>
    );
  }
  const hostname = tidyHostname(value);
  return (
    <form
      className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700"
      onSubmit={(e) => {
        e.preventDefault();
        void action.run('add', (who, d) => addDomain(who, d, hostname));
      }}
    >
      <label htmlFor={id} className="text-sm font-medium text-slate-700 dark:text-slate-200">
        Your domain
      </label>
      <input
        id={id}
        value={value}
        autoFocus
        placeholder="www.example.com"
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        inputMode="url"
        onChange={(e) => setValue(e.target.value)}
        className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
      />
      <p className="text-xs text-slate-500 dark:text-slate-400">
        A subdomain such as www. You add one record where your domain’s DNS is managed; HTTPS is
        free and automatic.
      </p>
      {action.error ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {action.error.message}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button size="sm" type="submit" disabled={!hostname || action.busy !== null}>
          {action.busy ? 'Adding' : 'Add Domain'}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function DomainCard({ domain, canManage }: { domain: DomainStatus; canManage: boolean }) {
  const action = usePublishAction();
  const { copied, flash } = useCopiedFlash();
  const [removing, setRemoving] = useState(false);
  const now = useNow(15_000);
  const tone = TONE[domain.state];
  const live = domain.state === 'live';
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
  const label = live ? DOMAIN_LABEL.live : domain.detail || DOMAIN_LABEL[domain.state];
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
      className={`flex flex-col gap-2.5 rounded-xl border p-3 ${BOX[tone]}`}
    >
      <div className="flex items-center gap-2.5">
        <StateDot tone={tone} />
        <div className="min-w-0 flex-1 leading-snug">
          <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
            {domain.hostname}
          </p>
          <p className="text-[13px] text-[var(--ink)]">
            {label}
            {checked && !live ? ` · ${checked}` : ''}
          </p>
        </div>
        {live ? (
          <a
            href={`https://${domain.hostname}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
          >
            Open
          </a>
        ) : null}
      </div>
      {!live && domain.records.length > 0 ? (
        <table className="w-full table-fixed overflow-hidden rounded-lg border border-black/10 bg-white text-left font-mono text-[12.5px] leading-relaxed text-slate-700 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200">
          <caption className="sr-only">The DNS record to add</caption>
          <thead>
            <tr className="text-[11px] font-sans font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <th scope="col" className="w-[22%] px-2.5 pt-2">
                Type
              </th>
              <th scope="col" className="w-[30%] px-2.5 pt-2">
                Name
              </th>
              <th scope="col" className="px-2.5 pt-2">
                Value
              </th>
            </tr>
          </thead>
          <tbody>
            {domain.records.map((r) => (
              <tr key={`${r.type}-${r.name}`}>
                <td className="px-2.5 pb-2 font-semibold">{r.type}</td>
                <td className="break-all px-2.5 pb-2 font-semibold">{r.name}</td>
                <td className="break-all px-2.5 pb-2 font-semibold">{r.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {!live ? <p className="text-[13px] text-[var(--ink)]">{DOMAIN_HINT[domain.state]}</p> : null}
      {action.error && action.error.key !== 'poll' ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {action.error.message}
        </p>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {copied ? 'Record copied' : action.busy === 'check' ? 'Checking' : ''}
      </span>
      {removing ? (
        <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm text-slate-700 dark:text-slate-200">
            Remove {domain.hostname}? The site goes back to its free address, and the domain stops
            showing it.
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={action.busy !== null}
              onClick={() => void action.run('remove', removeDomain)}
            >
              {action.busy === 'remove' ? 'Removing' : 'Remove Domain'}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setRemoving(false)}>
              Keep It
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {!live && domain.records.length > 0 ? (
            <Button size="sm" variant="secondary" onClick={copyRecords}>
              {copied ? 'Copied' : domain.records.length > 1 ? 'Copy Records' : 'Copy Record'}
            </Button>
          ) : null}
          {!live ? (
            <Button
              size="sm"
              disabled={action.busy !== null}
              onClick={() => void action.run('check', checkDomain)}
            >
              {action.busy === 'check' ? 'Checking' : 'Check Again'}
            </Button>
          ) : null}
          {canManage ? (
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setRemoving(true)}>
              Remove
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}
