'use client';

import { TeamTile } from '@liveworkspace/account-menu/team-tile';
import { TIER_NAMES, type PriceList, type SubscriptionSummary } from '@liveworkspace/subscription';
import {
  mayManageBilling,
  mayOpenBilling,
  payerLine,
  PayerNotice,
  ProBadge,
  UPGRADE_LABEL,
  type Space,
} from '@liveworkspace/subscription-ui';
import { Button, Spinner } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { SETTINGS_CARD_SLOT } from '../../SettingsGroup';
import { BackOnFree } from './BackOnFree';
import {
  askedLine,
  cancellingBody,
  cancellingTitle,
  pastDueBody,
  requestLine,
  requestsLine,
  spaceStanding,
} from './copy';

const QUIET = 'text-xs leading-normal text-slate-500 dark:text-slate-400';

type Actions = {
  busy: boolean;
  onUpgrade: () => void;
  onAsk: () => void;
  onBilling: () => void;
  /** Our own billing page, for an admin whose card doesn't pay. */
  onOpenBilling: () => void;
  onAddCard: () => void;
};

/** One space under Your Spaces: its tier and members, what it pays for whoever pays, and what this person may do. */
export function SpaceRow({
  space,
  prices,
  onDismissEnded,
  ...actions
}: Actions & { space: Space; prices: PriceList; onDismissEnded: () => void }) {
  const { summary, name, admin } = space;
  const paid = summary.tier !== 'free';
  const manages = mayManageBilling(summary, admin);
  const pays = space.paidBy ? null : payerLine(summary, { admin });
  const asked = askedLine(space);
  // The space's paid tier ended lately: the service says so to its admins alone, until one dismisses it.
  const lapsed = admin && !paid && summary.endedAt !== undefined;
  return (
    <li
      data-subscription-space={space.teamId ?? 'mine'}
      data-subscription-tier={summary.tier}
      data-subscription-state={summary.state ?? 'none'}
      className={`flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3.5 ${SETTINGS_CARD_SLOT}`}
    >
      {lapsed ? (
        <div className="basis-full">
          <BackOnFree space={space} onUpgrade={actions.onUpgrade} onDismiss={onDismissEnded} />
        </div>
      ) : null}
      <TeamTile name={name} />
      <div className="flex min-w-0 flex-[1_1_13rem] flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
          <span className="min-w-0 truncate">{name}</span>
          {paid ? <ProBadge form="solid" size="sm" label={`${name} Is on Pro`} /> : null}
        </span>
        <span className={QUIET}>{spaceStanding(space, prices)}</span>
        {pays ? (
          <span data-space-payer={summary.payer?.who} className={QUIET}>
            <bdi>{pays}</bdi>
          </span>
        ) : null}
        {asked ? (
          <span data-space-asked className={QUIET}>
            {asked}
          </span>
        ) : null}
      </div>
      <SpaceAction space={space} {...actions} />
      {/* Under its own row’s words, so it can’t be read as the row above’s; each title names the space too. */}
      {space.paidBy ? null : manages ? (
        <BillingBanner
          summary={summary}
          name={name}
          busy={actions.busy}
          onPortal={actions.onBilling}
        />
      ) : admin ? (
        // Somebody else's card pays (subscription.md "Whose card pays"): nothing to open, and what can be done.
        <div className="basis-full empty:hidden">
          <PayerNotice
            paid={summary}
            graceEnds={summary.graceEnds}
            name={name}
            inList
            busy={actions.busy}
            onAddCard={actions.onAddCard}
          />
        </div>
      ) : null}
      <SpaceRequests space={space} />
    </li>
  );
}

// Each button names its space for a screen reader, as a list of the same words would say nothing.
function SpaceAction({
  space: { admin, name, summary, paidBy },
  busy,
  onUpgrade,
  onAsk,
  onBilling,
  onOpenBilling,
}: Actions & { space: Space }) {
  const free = summary.tier === 'free';
  if (free) {
    const label = admin ? UPGRADE_LABEL : 'Ask an Admin';
    return (
      <Button
        variant="secondary"
        size="sm"
        aria-label={`${label}: ${name}`}
        onClick={admin ? onUpgrade : onAsk}
      >
        {label}
      </Button>
    );
  }
  // Its organisation's page, or a billing page that is only the payer's.
  const opens = !paidBy && mayOpenBilling(summary, admin);
  if (paidBy ? !admin : !opens && !mayManageBilling(summary, admin)) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      aria-label={`Manage Billing: ${name}`}
      busy={busy}
      onClick={opens ? onOpenBilling : onBilling}
    >
      {busy ? <Spinner /> : null}
      Manage Billing
    </Button>
  );
}

/** The banner over a subscription that needs its admin: a failed renewal, or a cancel still running out. */
function BillingBanner({
  summary,
  name,
  onPortal,
  busy,
}: {
  summary: SubscriptionSummary;
  name: string;
  onPortal: () => void;
  busy: boolean;
}) {
  const pastDue = summary.state === 'past_due';
  if (!pastDue && summary.state !== 'cancelling') return null;
  const action = pastDue ? 'Update Payment' : `Keep ${TIER_NAMES[summary.tier]}`;
  return (
    <div className="basis-full">
      <Callout
        tone={pastDue ? 'warning' : 'info'}
        size="md"
        role="status"
        title={`${name}: ${pastDue ? 'This Month’s Payment Didn’t Go Through' : cancellingTitle(summary)}`}
      >
        {/* The words beside the button, which drops under them where the cell is narrow. */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="min-w-0 flex-1 basis-56">
            {pastDue ? pastDueBody(summary) : cancellingBody(summary)}
          </span>
          <Button
            variant={pastDue ? 'primary' : 'secondary'}
            size="xs"
            className="relative touch-target shrink-0"
            aria-label={`${action}: ${name}`}
            busy={busy}
            onClick={onPortal}
          >
            {busy ? <Spinner /> : null}
            {action}
          </Button>
        </div>
      </Callout>
    </div>
  );
}

/**
 * What a Free space's admin is told of members asking for Pro (subscription.md "Ask an Admin"): one line, closed,
 * that opens on the newest few, each with who, the limit that prompted it, when, and their note.
 */
function SpaceRequests({ space }: { space: Space }) {
  const line = requestsLine(space);
  const { requests } = space.summary;
  if (!line || !requests) return null;
  const { count, latest } = requests;
  const more = count - latest.length;
  return (
    <details data-space-requests={count} className="group basis-full pl-12">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-2 rounded-md text-xs font-medium text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 dark:text-slate-200 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-amber-500" />
        {line}
        <span
          aria-hidden
          className="text-slate-400 transition-transform group-open:rotate-90 dark:text-slate-500"
        >
          ›
        </span>
      </summary>
      <ul className="mt-2 flex flex-col gap-2 border-l-2 border-slate-200 pl-3 dark:border-slate-700">
        {latest.map((request) => (
          <li key={`${request.at}-${request.name}`} className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
              {requestLine(request)}
            </span>
            {request.note ? (
              <span className="line-clamp-3 text-xs leading-normal break-words whitespace-pre-line text-slate-500 dark:text-slate-400">
                {`“${request.note}”`}
              </span>
            ) : null}
          </li>
        ))}
        {more > 0 ? (
          <li className="text-xs text-slate-500 dark:text-slate-400">{`and ${more} more`}</li>
        ) : null}
      </ul>
    </details>
  );
}
