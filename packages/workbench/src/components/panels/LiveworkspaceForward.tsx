'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { siteUrl } from '@liveworkspace/sites';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { ManagedOnLiveworkspace } from './ManagedOnLiveworkspace';

// An old link of an editor's that liveworkspace.app answers now (a team's join link, an invite's Decline), forwarded
// there with its query (liveworkspace/docs/specs/003-accounts/accounts.md "The join link", "Invitations"): siteUrl
// keeps a dev server on the local liveworkspace port, and NEXT_PUBLIC_ACCOUNTS_SITE_URL points a staging build at
// staging. The card is the fallback if the forward doesn't run.
const siteBase = () =>
  withoutTrailingSlashes(
    process.env.NEXT_PUBLIC_ACCOUNTS_SITE_URL ||
      siteUrl('liveworkspace.app', 'https://www.liveworkspace.app'),
  );

const noSubscribe = () => () => {};
const readSearch = () => window.location.search;
const serverSearch = () => '';

export function LiveworkspaceForward({
  path,
  title,
  body,
  cta,
}: {
  /** The path on liveworkspace.app that answers the link (`/join`). */
  path: string;
  title: string;
  body: string;
  cta: string;
}) {
  const search = useSyncExternalStore(noSubscribe, readSearch, serverSearch);
  const url = `${siteBase()}${path}`;

  useEffect(() => {
    window.location.replace(`${url}${window.location.search}`);
  }, [url]);

  return <ManagedOnLiveworkspace title={title} body={body} href={`${url}${search}`} cta={cta} />;
}

// /join?token=…: where a team's join link used to land (docs/specs/013-workspace/teams.md). Teams are run on
// liveworkspace.app now (liveworkspace/docs/specs/003-accounts/accounts.md "The join link"), so an old link forwards
// there with its token. An editor that forwards rather than pointing at the Explorer (livediagram, livehuddle)
// serves it as its app/join/page.tsx; `index: false` is inherited from its root layout.
export function JoinForwardPage() {
  return (
    <LiveworkspaceForward
      path="/join"
      title="Teams are on liveworkspace.app"
      body="Your teams work in every liveworkspace app. Taking you to liveworkspace.app to join this team."
      cta="Join on liveworkspace.app"
    />
  );
}

// /join/decline?token=…: where an invite email's Decline link used to land. Invitations are answered on
// liveworkspace.app now (liveworkspace/docs/specs/003-accounts/accounts.md "Invitations"), so an old link forwards
// there with its token: such an editor's app/join/decline/page.tsx.
export function DeclineInviteForwardPage() {
  return (
    <LiveworkspaceForward
      path="/join/decline"
      title="Invitations are on liveworkspace.app"
      body="Team invitations are answered on liveworkspace.app. Taking you there to decline this invite."
      cta="Decline on liveworkspace.app"
    />
  );
}
