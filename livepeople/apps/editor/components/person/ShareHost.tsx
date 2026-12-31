'use client';

import { ShareDialog } from '@liveworkspace/explorer';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideTriangleAlert } from '@liveworkspace/icons/lucide';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useToast } from '@/hooks/ui/useToast';
import { shareHelpHref, shareUrl, trackShare } from '@/lib/explorer-host';
import { apiTeamMembers } from '@/lib/api/team-people';
import { firstName, usePersonPage } from './context';

const WarnIcon = lucideGlyph(lucideTriangleAlert, 18);

/** Everything in a file goes with it, so that is said wherever it can be shared. */
export function SharedWhole({
  name,
  records,
  team,
}: {
  name: string;
  records: number;
  team: boolean;
}) {
  return (
    <div className="flex gap-3 rounded-xl bg-amber-50 p-4 text-sm leading-snug text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
      <WarnIcon aria-hidden className="mt-0.5 shrink-0" />
      <p>
        <strong className="font-semibold">
          {records > 1
            ? `Whoever opens a pass sees all ${records.toLocaleString()} records about ${name}:`
            : `Whoever opens a pass sees everything about ${name}:`}
        </strong>{' '}
        every catchup and how it felt, performance, reviews, meetings and comments, past and future.
        {team ? ' Everyone in this team already can.' : ''} They must sign in first, and nothing
        tells {name}.
      </p>
    </div>
  );
}

export function ShareHost({ onClose }: { onClose: () => void }) {
  const { person, as } = usePersonPage();
  const toast = useToast();
  const { teamId } = person;
  return (
    <ShareDialog
      client={indexClient}
      item={{
        id: person.id,
        app: 'livepeople',
        kind: 'person',
        sharedVia: null,
        title: person.name,
        teamId,
      }}
      {...(teamId ? { loadTeamMembers: () => apiTeamMembers(as.who.id, teamId) } : {})}
      viewerUserId={as.who.id}
      tabs={[]}
      initialView="passes"
      shareUrl={shareUrl}
      helpHref={shareHelpHref}
      onTelemetry={trackShare}
      notify={(text, tone) => toast[tone](text)}
      appSection={
        <SharedWhole
          name={firstName(person.name)}
          records={person.records.length}
          team={teamId !== null}
        />
      }
      onClose={onClose}
    />
  );
}
