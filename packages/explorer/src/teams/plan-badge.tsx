'use client';

// A space's tier marks (one-explorer.md "Pro"): the Free Plan pill and the Pro badge after a space's name, and the
// hooks behind them. Kept apart from TeamPlan.tsx so My Work's header, in the Explorer's first load, carries no upgrade
// flow (site.md "Performance and limits"): the badge is a plain link to the pricing page.

import {
  getProHref,
  ProBadge,
  proOn,
  spacesOf,
  usePricingHref,
  useSubscription,
} from '@liveworkspace/subscription-ui';
import { useOptionalExplorer } from '../explorer/context';
import { FOCUS_RING } from '../ui/classes';

/** Whether a space is on a paid tier, for the Pro badge after its name: My Work (`null`) or any other
 *  space. False with Pro off, until the service answers, or for a team it doesn't list yet. */
function useSpacePro(teamId: string | null): boolean {
  const load = useSubscription();
  if (!proOn() || load.status !== 'ready') return false;
  if (teamId === null) return load.me.personal.tier !== 'free';
  const team = load.me.teams.find((t) => t.teamId === teamId);
  return !!team && team.tier !== 'free';
}

/** Whether a space is on Free (My Work for `null`): false with Pro off or until the service answers. */
export function useSpaceFree(teamId: string | null): boolean {
  const load = useSubscription();
  if (!proOn() || load.status !== 'ready') return false;
  if (teamId === null) return load.me.personal.tier === 'free';
  const team = load.me.teams.find((t) => t.teamId === teamId);
  return !!team && team.tier === 'free';
}

const LOOKS = {
  /** Beside a space's name, at the top of its page. */
  header: {
    word: 'Free Plan',
    pill: 'px-2 py-0.5 text-[11px] bg-slate-100 text-slate-600 ring-slate-200 hover:text-slate-800 dark:bg-slate-700 dark:text-slate-300 dark:ring-slate-600 dark:hover:text-slate-100',
  },
  /** In a row's plan column, the size and quiet look of the pills around it (org-list.tsx StatusPill). */
  row: {
    word: 'Free',
    pill: 'h-6 whitespace-nowrap px-2.5 text-[11.5px] bg-transparent text-slate-500 ring-slate-300 hover:text-slate-700 dark:text-slate-400 dark:ring-slate-600 dark:hover:text-slate-200',
  },
} as const;

/** Whether `href` leaves this page's site, or this page is in a frame: followed in a new tab, so nothing open is lost.
 *  Asked in the browser only (the badge is drawn once the subscription has answered). */
function leavesPage(href: string): boolean {
  if (typeof window === 'undefined') return false;
  return (
    new URL(href, window.location.href).origin !== window.location.origin ||
    window.self !== window.top
  );
}

/**
 * The one Free Plan badge (subscription.md "The Free Plan badge leads to upgrading"): a real link to the pricing page
 * with Choose a Space open on this space. It never lets a press reach what it sits in (a row, a card).
 */
export function FreePlanBadge({
  teamId,
  name,
  canUpgrade,
  look = 'header',
  inExplorer = null,
}: {
  /** The space: a team's id, or null for My Work. */
  teamId: string | null;
  /** The space's name, for a screen reader; never in the address. */
  name: string;
  /** Whether the reader may subscribe the space: anyone else is led to asking an admin. */
  canUpgrade: boolean;
  look?: keyof typeof LOOKS;
  /** Where the space is upgraded in the Explorer instead (its organisation's Billing): the address, and going there. */
  inExplorer?: { href: string; open: () => void } | null;
}) {
  const onWorkspace = useOptionalExplorer()?.onWorkspace;
  const pricing = usePricingHref();
  const href = inExplorer?.href ?? getProHref(pricing, teamId);
  const newTab = !inExplorer && leavesPage(href);
  const { word, pill } = LOOKS[look];
  const does = canUpgrade ? `Upgrade ${name} to Pro` : `Ask an Admin to Upgrade ${name} to Pro`;
  return (
    <a
      href={href}
      {...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      data-space-free-plan=""
      aria-label={`${word}: ${does}${newTab ? ' (opens in a new tab)' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        onWorkspace?.('Pro.Badge');
        if (!inExplorer || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
          return;
        e.preventDefault();
        inExplorer.open();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.stopPropagation();
      }}
      className={`relative touch-target-y inline-flex shrink-0 cursor-pointer items-center rounded-full font-semibold no-underline ring-1 transition duration-micro hover:bg-slate-200/80 active:opacity-80 motion-safe:active:scale-[0.98] dark:hover:bg-slate-600 ${pill} ${FOCUS_RING}`}
    >
      <span className="text-optical-line">{word}</span>
    </a>
  );
}

/** A space page's header plan: the Free Plan badge on Free, the Pro badge on a paid tier, nothing with Pro off. */
export function SpacePlanBadge({ teamId }: { teamId: string | null }) {
  const load = useSubscription();
  const free = useSpaceFree(teamId);
  if (!free || load.status !== 'ready') return <SpaceProBadge teamId={teamId} size="md" />;
  const space = spacesOf(load.me).find((s) => s.teamId === teamId);
  if (!space) return null;
  return <FreePlanBadge teamId={teamId} name={space.name} canUpgrade={space.admin} />;
}

/** The Pro badge after a paid space's name (a team's page header, the sidebar, Home's Spaces); nothing otherwise. */
export function SpaceProBadge({
  teamId,
  size = 'sm',
}: {
  teamId: string | null;
  size?: 'sm' | 'md';
}) {
  return useSpacePro(teamId) ? (
    <ProBadge form="solid" size={size} label="Pro" className="shrink-0" />
  ) : null;
}
