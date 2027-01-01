'use client';

// The GitHub page's way in (docs/specs/027-repositories/github-diagrams.md "Pro"): Connect where the person may, and
// where the space it is pressed from is on Free, Upgrade to Pro in its place, for that space, with what Pro adds; a
// member who can't buy for it asks an admin. The api decides which (`needsPro`), and is asked again once the plan moves.
import type { ReactNode } from 'react';
import { Button } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { ASK_ADMIN_SENTENCE, useRefreshSubscription } from '@liveworkspace/subscription-ui';
import {
  TierOfferButton,
  useItemTier,
  useTierReread,
} from '@liveworkspace/subscription-ui/item-tier';
import { GithubMarkIcon } from '@livediagram/ui';

export function GithubConnect({
  needsPro,
  label,
  secondary = false,
  busy,
  onConnect,
  onReread,
  children,
}: {
  /** The space that needs Pro first, as the api named it; undefined where Connect is open. */
  needsPro: string | undefined;
  label: string;
  secondary?: boolean;
  busy: 'connect' | number | null;
  onConnect: () => void;
  onReread: () => void;
  /** What stands beside the button. */
  children?: ReactNode;
}) {
  const tier = useItemTier(needsPro);
  useTierReread(tier, onReread);
  const refresh = useRefreshSubscription();
  // Bought a moment ago: the api is being asked again, and refuses the press if it isn't so.
  if (!needsPro || tier.paid)
    return (
      <div className="flex flex-wrap justify-center gap-2 phone:flex-col">
        <Button
          variant={secondary ? 'secondary' : 'primary'}
          className="pointer-coarse:min-h-11"
          disabled={busy !== null}
          onClick={onConnect}
        >
          <GithubMarkIcon size={16} />
          {busy === 'connect' ? 'Going to GitHub…' : label}
        </Button>
        {children}
      </div>
    );
  // The person's own space, with no diagram of theirs open.
  const own = needsPro.startsWith('p:');
  const known = tier.owner.status === 'ready';
  return (
    <div className="flex flex-col gap-4">
      <Callout
        tone="info"
        title={own ? 'Your own space is on Free' : 'This diagram’s space is on Free'}
      >
        <span className="block">
          With Pro, a repository can take charge of a space’s diagrams: they lock here, and every
          change goes in as a pull request.
        </span>
        <span className="mt-1.5 block">
          Linking a repository and syncing copies to it stays free.
        </span>
        {own ? (
          <span className="mt-1.5 block">
            Is another of your spaces on Pro? Open a diagram in it and connect from there.
          </span>
        ) : null}
        {known && tier.action !== 'upgrade' ? (
          <span className="mt-1.5 block">{ASK_ADMIN_SENTENCE}</span>
        ) : null}
      </Callout>
      <div className="flex flex-wrap justify-center gap-2 phone:flex-col [&_button]:pointer-coarse:min-h-11">
        {known ? (
          <TierOfferButton tier={tier} limitKey="githubDiagrams" size="sm" />
        ) : (
          <Button
            busy={!tier.settled}
            onClick={() => {
              void refresh();
              onReread();
            }}
          >
            {tier.settled ? 'Check Again' : 'Checking Your Plan…'}
          </Button>
        )}
        {children}
      </div>
    </div>
  );
}
