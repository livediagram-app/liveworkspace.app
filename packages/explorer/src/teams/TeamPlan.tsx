'use client';

// A space's Plan box on its People tab (liveworkspace/docs/specs/019-subscription/subscription.md "A team's page in the
// Explorer"): who is in it, the tier, and the one action whoever is looking may take, where the space is run. Its button
// is never the filled one: Google Drive's beside it is, so both asking for Pro read as one offer. It holds its place
// while the service answers, and is nothing with Pro off, without a subscription provider, or for a guest.

import { useState } from 'react';
import { TIER_NAMES } from '@liveworkspace/subscription';
import {
  BillingDialog,
  billingErrorMessage,
  mayManageBilling,
  mayOpenBilling,
  payerLine,
  payerNotice,
  PayerNotice,
  ProBadge,
  proOn,
  seatsCatchingUp,
  spacesOf,
  UPGRADE_LABEL,
  useBilling,
  useSubscription,
  useUpgrade,
} from '@liveworkspace/subscription-ui';
import { Button, Spinner, usePageRestore } from '@liveworkspace/ui';
import { useTeams } from './context';
import type { TeamMember } from '../data/teams';
import { CARD_BUTTON, CARD_EDGE, CARD_TEXT, PictureCard } from '../ui/picture-ground';
import { SKELETON } from '../ui/classes';
import { PlacesArt } from './page/people-art';
import { memberState } from './rules';
import { useSpaceFree, SpacePlanBadge, SpaceProBadge } from './plan-badge';

// The light tier marks live in plan-badge.tsx, so a page's header needs no upgrade flow to draw them.
export { useSpaceFree, SpacePlanBadge, SpaceProBadge };

const PRO_LINE = 'Pro makes room for more people and raises the space’s limits.';

const ART = 'h-24';

export function TeamPlan({
  teamId,
  members,
}: {
  /** The space, or null for the person's own My Work. */
  teamId: string | null;
  /** Its people, as its page has them: in the picture, and counted against Free's places. */
  members: readonly TeamMember[];
}) {
  const load = useSubscription();
  const upgrade = useUpgrade();
  const billing = useBilling();
  const { organisations } = useTeams();
  const [opening, setOpening] = useState(false);
  const [managing, setManaging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Back from the portal brings the page as it was left: the button is let go (busy-buttons.md).
  usePageRestore(() => setOpening(false));
  if (!proOn()) return null;
  if (load.status === 'loading') return <PlanLoading />;
  if (load.status !== 'ready') return null;
  const space = spacesOf(load.me).find((s) => s.teamId === teamId);
  if (!space) return null;
  const { owner, admin, summary: team } = space;
  const free = team.tier === 'free';
  // Paid by its organisation (subscription.md "Organisations"): no checkout or portal of its own.
  const paidBy = space.paidBy
    ? (organisations.find((o) => o.id === space.paidBy)?.name ?? 'its organisation')
    : null;
  const paidLine = paidBy ? `Pro, paid by ${paidBy}.` : null;
  const leave = (how: 'portal' | 'checkout') => {
    if (!billing) return;
    setOpening(true);
    setError(null);
    billing[how](owner).catch((failure: unknown) => {
      setOpening(false);
      setError(billingErrorMessage(failure));
    });
  };
  const action = paidBy ? null : free ? (
    admin ? (
      <Button
        variant="secondary"
        className={`${CARD_BUTTON} ${CARD_EDGE}`}
        onClick={() => upgrade.openUpgrade({ owner })}
      >
        {UPGRADE_LABEL}
      </Button>
    ) : (
      <Button
        variant="secondary"
        className={`${CARD_BUTTON} ${CARD_EDGE}`}
        onClick={() => upgrade.openAskAdmin({ owner })}
      >
        Ask an Admin
      </Button>
    )
  ) : mayManageBilling(team, admin) && billing ? (
    <Button
      variant="secondary"
      className={`${CARD_BUTTON} ${CARD_EDGE}`}
      busy={opening}
      onClick={() => leave('portal')}
    >
      {opening ? <Spinner /> : null}
      Manage Billing
    </Button>
  ) : mayOpenBilling(team, admin) && billing ? (
    <Button
      variant="secondary"
      className={`${CARD_BUTTON} ${CARD_EDGE}`}
      onPointerEnter={() => void BillingDialog.preload()}
      onClick={() => setManaging(true)}
    >
      Manage Billing
    </Button>
  ) : null;
  const dialog = managing ? (
    <BillingDialog owner={owner} name={space.name} paid={team} onClose={() => setManaging(false)} />
  ) : null;
  // Whose card pays, and what an admin can do once somebody else's stops (subscription.md "Whose card pays").
  const pays = paidBy ? null : payerLine(team, { admin });
  const words = !paidBy && admin ? payerNotice(team, team.graceEnds) : null;
  const notice = words ? (
    <PayerNotice
      paid={team}
      graceEnds={team.graceEnds}
      name={space.name}
      busy={opening}
      onAddCard={billing ? () => leave('checkout') : null}
    />
  ) : null;
  const joined = members.filter((m) => m.status === 'joined');
  const invited = members.filter((m) => memberState(m) === 'invited').length;
  const places = typeof team.limits.spaceMembers === 'number' ? team.limits.spaceMembers : null;
  return (
    <PictureCard
      id="team-plan"
      title="Plan"
      tone={free ? 'quiet' : words?.tone === 'warning' ? 'warn' : 'calm'}
      artClass={ART}
      art={<PlacesArt joined={joined} invited={invited} places={free ? places : null} />}
      data-team-plan={team.tier}
      status={
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
          {free ? (
            `${TIER_NAMES[team.tier]}${places === null ? '' : ` · ${joined.length + invited} of ${places} places`}`
          ) : (
            <>
              <ProBadge form="solid" size="sm" />
              {`${team.seats} ${team.seats === 1 ? 'seat' : 'seats'}`}
            </>
          )}
        </span>
      }
    >
      {seatsCatchingUp(team) ? <p className={CARD_TEXT}>{seatsCatchingUp(team)}.</p> : null}
      {free ? <p className={CARD_TEXT}>{PRO_LINE}</p> : null}
      {paidLine ? (
        <p data-team-paid-by="" className={CARD_TEXT}>
          <bdi>{paidLine}</bdi>
        </p>
      ) : null}
      {pays ? (
        <p data-team-payer={team.payer?.who} className={CARD_TEXT}>
          <bdi>{pays}.</bdi>
        </p>
      ) : null}
      {notice}
      {error ? (
        <p role="alert" className="m-0 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
      {action}
      {dialog}
    </PictureCard>
  );
}

/** The box at Free's height, so what is under it stays put when the plan lands. */
function PlanLoading() {
  return (
    <PictureCard
      id="team-plan"
      title="Plan"
      tone="quiet"
      artClass={ART}
      art={null}
      data-team-plan="loading"
      status={<span aria-hidden className={`h-3 w-24 ${SKELETON}`} />}
    >
      <span aria-hidden className={`h-[39px] w-full ${SKELETON}`} />
      <span aria-hidden className={`h-9 w-full max-sm:h-11 ${SKELETON}`} />
    </PictureCard>
  );
}
