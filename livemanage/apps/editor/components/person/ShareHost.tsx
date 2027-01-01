'use client';

import { ShareDialog } from '@liveworkspace/explorer';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useToast } from '@/hooks/ui/useToast';
import { shareHelpHref, shareUrl, trackShare } from '@/lib/explorer-host';
import { apiTeamMembers } from '@/lib/api/team-people';
import { usePersonPage } from './context';

/** The platform's Share dialog, which says itself how many records a pass opens and to whom. */
export function ShareHost({ onClose }: { onClose: () => void }) {
  const { person, as } = usePersonPage();
  const toast = useToast();
  const { teamId } = person;
  return (
    <ShareDialog
      client={indexClient}
      item={{
        id: person.id,
        app: 'livemanage',
        kind: 'person',
        sharedVia: null,
        title: person.name,
        teamId,
        // What the dialog's own warning counts: this page knows it before the index does.
        summary: { records: person.records.length },
      }}
      {...(teamId ? { loadTeamMembers: () => apiTeamMembers(as.who.id, teamId) } : {})}
      viewerUserId={as.who.id}
      tabs={[]}
      initialView="passes"
      shareUrl={shareUrl}
      helpHref={shareHelpHref}
      onTelemetry={trackShare}
      notify={(text, tone) => toast[tone](text)}
      onClose={onClose}
    />
  );
}
