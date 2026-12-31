'use client';

// The GitHub page in Tools (docs/specs/027-repositories/github-diagrams.md "Connecting"): a person's own connections. With
// none, what connecting does and the button that goes to GitHub; with some, each repository, whether its livediagram.toml
// puts it in charge, its diagrams and where each stands or why it did not lock, and Disconnect.
import { useCallback, useEffect, useState } from 'react';
import { lucideCheck, lucideTriangleAlert } from '@liveworkspace/icons/lucide';
import {
  Button,
  ButtonContent,
  buttonClassName,
  EmptyState,
  IconSlot,
  lucideGlyph,
} from '@liveworkspace/ui';
import { sameSpace } from '@liveworkspace/subscription';
import { ProBadge } from '@liveworkspace/subscription-ui';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { TierOfferButton, useItemTier } from '@liveworkspace/subscription-ui/item-tier';
import { Callout } from '@liveworkspace/ui/callout';
import { relativeSince } from '@liveworkspace/ui/relative-time';
import { useToast } from '@liveworkspace/ui/toast';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import { useNow } from '@liveworkspace/workbench/hooks/ui/useNow';
import { useConfirm } from '@liveworkspace/workbench/hooks/ui/useConfirm';
import type {
  GithubAccountResponse,
  GithubConnectionView,
  GithubRepositoryView,
} from '@livediagram/api-schema';
import { GithubMarkIcon } from '@livediagram/ui';
import { apiGithubAccount, apiGithubDisconnect, apiGithubStart } from '@/lib/api-client';
import { ApiError } from '@/lib/api/core';
import { helpArticleHref } from '@/lib/help-articles';
import { GithubConnect } from './GithubConnect';
import { MARK_ICON } from './github-glyphs';
import { ExternalIcon } from './github-panel-parts';
import { badgeWords, linkWords, NOT_KEPT_WORDS } from './github-words';

const CheckIcon = /* @__PURE__ */ lucideGlyph(lucideCheck, 12);
const WarnIcon = /* @__PURE__ */ lucideGlyph(lucideTriangleAlert, 12);

/** How often the page looks again while a repository is still being read for the first time. */
export const GITHUB_WAITING_MS = 2_000;

/** When the page looks once more at a diagram that needs Pro: its space may have just been upgraded. */
export const GITHUB_TIER_MS = 4_000;

const FACTS = [
  'Writes files and opens pull requests, nothing else.',
  'Locks only what livediagram.toml puts the repository in charge of.',
  'Only people who can push can unlock.',
];

const OUT = { target: '_blank', rel: 'noreferrer noopener' } as const;
const plural = (n: number) => `${n} ${n === 1 ? 'diagram' : 'diagrams'}`;

export function GithubPage({
  ownerId,
  documentId,
  onLeave,
}: {
  ownerId: string;
  documentId: string | null;
  onLeave: () => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const [account, setAccount] = useState<GithubAccountResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<'connect' | number | null>(null);

  const load = useCallback(
    () =>
      apiGithubAccount(ownerId, documentId).then(
        (next) => {
          setFailed(next === null);
          if (next) setAccount(next);
        },
        (err: unknown) => {
          console.warn('[github] connections not read', err);
          setFailed(true);
        },
      ),
    [ownerId, documentId],
  );
  useEffect(() => void load(), [load]);
  const reread = useCallback(() => void load(), [load]);
  // Just connected: the first read of a repository takes a moment.
  const waiting = !!account?.connections.some((c) =>
    c.repositories.some((r) => r.link === 'waiting'),
  );
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void load(), GITHUB_WAITING_MS);
    return () => clearInterval(timer);
  }, [waiting, load]);

  const needsPro = !!account?.connections.some((c) =>
    c.repositories.some((r) => r.diagrams.some((d) => d.reason === 'needs_pro')),
  );
  useEffect(() => {
    if (!needsPro) return;
    const timer = setTimeout(() => void load(), GITHUB_TIER_MS);
    return () => clearTimeout(timer);
  }, [needsPro, load]);

  const connect = async () => {
    setBusy('connect');
    try {
      window.location.assign(
        await apiGithubStart(ownerId, 'connect', documentId ? `/document/${documentId}` : '/'),
      );
    } catch (err) {
      console.warn('[github] connect not started', err);
      // The space went to Free since the page asked: the api says so again, and Upgrade takes Connect's place.
      if (err instanceof ApiError && err.code === 'github_needs_pro') void load();
      else toast.error("livediagram didn't answer. Try again in a moment.");
      setBusy(null);
    }
  };
  const disconnect = async (connection: GithubConnectionView) => {
    const kept = lockedIn(connection.repositories);
    const ok = await confirm({
      title: 'Disconnect GitHub?',
      message:
        kept === 0
          ? 'No diagram is locked by it. Open pull requests stay open on GitHub.'
          : `${plural(kept)} ${kept === 1 ? 'unlocks and stays' : 'unlock and stay'} in livediagram as ${kept === 1 ? 'it is' : 'they are'} now. Open pull requests stay open on GitHub.`,
      confirmLabel: 'Disconnect',
    });
    if (!ok) return;
    setBusy(connection.installationId);
    try {
      await apiGithubDisconnect(ownerId, connection.installationId);
      await load();
      toast.success(`Disconnected from ${connection.account}.`);
    } catch (err) {
      console.warn('[github] not disconnected', err);
      toast.error("Couldn't disconnect. Try again in a moment.");
    } finally {
      setBusy(null);
    }
  };

  if (!account)
    return failed ? (
      <div className="flex flex-col gap-3 p-4">
        <Callout tone="error" size="md" role="alert" title="Couldn't read your connections.">
          Try again in a moment.
        </Callout>
        <Button variant="secondary" className="self-start" onClick={() => void load()}>
          Try Again
        </Button>
      </div>
    ) : (
      <ToolSkeleton label="Loading GitHub" />
    );

  if (account.connections.length === 0)
    return (
      <div className="overflow-y-auto px-4 py-5 sm:px-5">
        <EmptyState
          compact
          icon={<GithubMarkIcon size={22} />}
          title="Connect GitHub"
          description="Keep diagrams in a repository. They lock here, and every change goes in as a pull request."
        />
        <ul className="mt-1 flex flex-col gap-2">
          {FACTS.map((fact) => (
            <li
              key={fact}
              className="flex items-start gap-2.5 rounded-lg bg-slate-50 px-3 py-2 text-[13px] leading-5 text-slate-700 dark:bg-slate-800/60 dark:text-slate-200"
            >
              <IconSlot
                size={20}
                aria-hidden
                className="rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
              >
                <CheckIcon />
              </IconSlot>
              {fact}
            </li>
          ))}
        </ul>
        {proOn() && !account.needsPro ? (
          <p className="mt-3 flex items-center gap-2 px-3 text-[13px] leading-5 text-slate-600 dark:text-slate-300">
            <ProBadge form="outline" size="sm" tooltip={false} />
            For diagrams in a space with Pro.
          </p>
        ) : null}
        <div className="mt-5">
          <GithubConnect
            needsPro={account.needsPro}
            label="Connect GitHub"
            busy={busy}
            onConnect={() => void connect()}
            onReread={reread}
          >
            <a
              {...OUT}
              href={helpArticleHref('diagramsInGithub')}
              className={buttonClassName({
                variant: 'secondary',
                className: 'pointer-coarse:min-h-11',
              })}
            >
              <ButtonContent>How It Works</ButtonContent>
            </a>
          </GithubConnect>
        </div>
      </div>
    );

  return (
    <div className="flex flex-col gap-6 overflow-y-auto px-4 py-5 sm:px-5">
      {account.connections.map((connection) => (
        <Connection
          key={connection.installationId}
          connection={connection}
          busy={busy === connection.installationId}
          onDisconnect={() => void disconnect(connection)}
          onLeave={onLeave}
          offered={account.needsPro}
        />
      ))}
      <GithubConnect
        needsPro={account.needsPro}
        label="Connect Another Account"
        secondary
        busy={busy}
        onConnect={() => void connect()}
        onReread={reread}
      />
    </div>
  );
}

const lockedIn = (repositories: readonly GithubRepositoryView[]): number =>
  repositories.reduce((n, r) => n + r.diagrams.filter((d) => d.state).length, 0);

function Connection({
  connection,
  busy,
  onDisconnect,
  onLeave,
  offered,
}: {
  connection: GithubConnectionView;
  busy: boolean;
  onDisconnect: () => void;
  onLeave: () => void;
  offered: string | undefined;
}) {
  const { account, connectedAt, manageUrl, repositories } = connection;
  const now = useNow(false);
  const web = new URL(manageUrl).origin;
  return (
    <section aria-label={account} className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <IconSlot
          size={40}
          aria-hidden
          className="rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
        >
          <GithubMarkIcon size={22} />
        </IconSlot>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
            {account}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Connected {relativeSince(connectedAt, now)}
          </p>
        </div>
        <a
          {...OUT}
          href={manageUrl}
          className={buttonClassName({
            variant: 'secondary',
            size: 'xs',
            className: 'shrink-0 pointer-coarse:min-h-11',
          })}
        >
          <ButtonContent>Change on GitHub</ButtonContent>
        </a>
      </div>
      <div className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between gap-3 text-[13px]">
          <h4 className="font-semibold text-slate-900 dark:text-slate-50">Repositories</h4>
          <span className="text-slate-600 dark:text-slate-400">
            {plural(lockedIn(repositories))} locked
          </span>
        </div>
        {repositories.map((repository) => (
          <Repository
            key={repository.id}
            web={web}
            repository={repository}
            onLeave={onLeave}
            offered={offered}
          />
        ))}
      </div>
      <div className="flex items-center gap-3 border-t border-slate-200 pt-3.5 dark:border-slate-700">
        <p className="min-w-0 flex-1 text-xs leading-[18px] text-slate-600 dark:text-slate-400">
          Disconnecting unlocks these diagrams and keeps them in livediagram.
        </p>
        <Button
          variant="secondary"
          size="xs"
          className="shrink-0 pointer-coarse:min-h-11"
          disabled={busy}
          onClick={onDisconnect}
        >
          {busy ? 'Disconnecting…' : 'Disconnect'}
        </Button>
      </div>
    </section>
  );
}

const PILL =
  'inline-flex h-[22px] shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap';
const PILL_TONE = {
  neutral:
    'bg-slate-50 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700',
  brand:
    'bg-brand-50 text-brand-800 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-200 dark:ring-brand-500/30',
  sky: 'bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-200 dark:ring-sky-500/30',
  amber:
    'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/30',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
} as const;

function StatePill({ diagram }: { diagram: GithubRepositoryView['diagrams'][number] }) {
  if (diagram.state) {
    const words = badgeWords({ state: diagram.state, view: null });
    const Icon = MARK_ICON[words.mark];
    return (
      <span className={`${PILL} ${PILL_TONE[words.tone]}`}>
        <Icon size={11} />
        <span className="text-optical-line">{words.label}</span>
      </span>
    );
  }
  return (
    <span className={`${PILL} ${PILL_TONE.amber}`}>
      <WarnIcon size={11} />
      <span className="text-optical-line">
        {diagram.reason ? NOT_KEPT_WORDS[diagram.reason].label : 'Not Locked'}
      </span>
    </span>
  );
}

// Upgrade to Pro for the space the diagram is in, or Ask an Admin for a team's member: never My Work's by default.
function SpaceOffer({ space }: { space: string | undefined }) {
  const tier = useItemTier(space);
  return (
    <div className="mt-2.5 empty:hidden">
      <TierOfferButton tier={tier} limitKey="githubDiagrams" size="sm" />
    </div>
  );
}

function Repository({
  web,
  repository,
  onLeave,
  offered,
}: {
  web: string;
  repository: GithubRepositoryView;
  onLeave: () => void;
  /** The space the page's foot already offers Pro for: not offered twice. */
  offered: string | undefined;
}) {
  const { name, branch, link, linkError, diagrams } = repository;
  const locked = diagrams.filter((d) => d.state).length;
  const left = diagrams.filter((d) => !d.state);
  const wants = left.find((d) => d.space && !sameSpace(d.space, offered))?.space;
  const reasons = [...new Set(left.flatMap((d) => (d.reason ? [d.reason] : [])))];
  const repo = `${web}/${name}`;
  const file = link === 'no_link_file' || link === 'waiting' ? null : 'livediagram.toml';
  return (
    <div
      data-github-repository={name}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="flex items-center gap-2.5 py-2.5 pl-3.5 pr-2.5">
        <div className="min-w-0 flex-1">
          <h5 className="truncate text-sm font-semibold leading-[19px] text-slate-900 dark:text-slate-50">
            {name.slice(name.indexOf('/') + 1)}
          </h5>
          <p className="text-xs leading-[18px] text-slate-600 [overflow-wrap:anywhere] dark:text-slate-400">
            {linkWords(link, locked, linkError)}
          </p>
        </div>
        <a
          {...OUT}
          href={
            file
              ? `${repo}/blob/${branch.split('/').map(encodeURIComponent).join('/')}/${file}`
              : repo
          }
          aria-label={file ? `Open ${file} in ${name}` : `Open ${name} on GitHub`}
          className="relative touch-target flex size-8 shrink-0 items-center justify-center rounded-md text-brand-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-brand-300 dark:hover:bg-slate-800"
        >
          <ExternalIcon />
        </a>
      </div>
      {diagrams.length > 0 ? (
        <ul>
          {diagrams.map((d, i) => (
            <li
              key={d.id ?? `hidden-${i}`}
              className="flex min-h-10 items-center gap-2.5 border-t border-slate-200 py-1 pl-3.5 pr-3 text-[13px] dark:border-slate-700"
            >
              {d.id ? (
                <a
                  href={`/document/${encodeURIComponent(d.id)}`}
                  onClick={onLeave}
                  className="min-w-0 flex-1 truncate font-medium text-slate-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-slate-200"
                >
                  {d.name ?? 'One of your diagrams'}
                </a>
              ) : (
                <span className="min-w-0 flex-1 truncate text-slate-600 dark:text-slate-400">
                  A diagram you can&apos;t manage
                </span>
              )}
              <StatePill diagram={d} />
            </li>
          ))}
        </ul>
      ) : null}
      {reasons.length > 0 ? (
        <div className="border-t border-slate-200 p-3 dark:border-slate-700">
          <Callout tone="warning" title={`${plural(left.length)} didn't lock.`}>
            {reasons.map((r) => (
              <span key={r} className="block">
                {NOT_KEPT_WORDS[r].label}: {NOT_KEPT_WORDS[r].line}
              </span>
            ))}
          </Callout>
          {wants ? <SpaceOffer space={wants} /> : null}
        </div>
      ) : null}
    </div>
  );
}
