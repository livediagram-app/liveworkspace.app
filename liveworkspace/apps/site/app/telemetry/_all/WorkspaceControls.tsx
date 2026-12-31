'use client';

import { useMemo } from 'react';
import { CompactEmptyState } from '@liveworkspace/ui';
import {
  WORKSPACE_TELEMETRY_PICKS,
  type TelemetrySummary,
  type TelemetryWindowKey,
} from '@liveworkspace/telemetry';
import { SparkGlyph } from '../_shared/glyphs';
import { previousSpanLabel, windowLabel } from '../_shared/windows';
import { pickFigures } from './pick-figures';
import { PickTable } from './PickTable';
import { CARD } from './styles';

// The one Explorer's newer controls on liveworkspace.app (one-explorer.md "Telemetry", owner 2026-12-12): Which Apps,
// space dashboards, the Pro card, the Inbox's team invitations and an organisation's controls, each counted.
const NAMES: Record<string, string> = {
  'Apps.One': 'Which Apps: One App',
  'Apps.Several': 'Which Apps: Several',
  'Apps.All': 'Which Apps: All Apps',
  'Dashboard.Edited': 'Space Dashboard Edited',
  'Widget.Added': 'Widget Added',
  'Widget.Removed': 'Widget Removed',
  'Pro.Upgrade': 'Pro Card: Upgrade',
  'Pro.Badge': 'Free Plan Badge',
  'Invitation.Joined': 'Team Invitation Joined',
  'Invitation.Declined': 'Team Invitation Declined',
  'Organisation.Restricted': 'Restrict Members On',
  'Organisation.AiOff': 'AI in Teams Off',
  'Organisation.AiOn': 'AI in Teams On',
  'Organisation.CommunityOff': 'Community Publishing Off',
  'Organisation.CommunityOn': 'Community Publishing On',
  'Organisation.Unrestricted': 'Restrict Members Off',
  'Organisation.TeamRemoved': 'Removed From Organisation',
  'Organisation.UpgradeTeam': 'Upgrade Space to Pro',
  'Courses.Opened': 'Courses Tab: Open a Course',
  'Courses.Results': 'Courses Tab: Results',
  'Courses.Unread': "Courses Tab: Didn't Load",
  'Courses.Retry': 'Courses Tab: Try Again',
};

export function WorkspaceControls({
  summary,
  active,
}: {
  summary: TelemetrySummary;
  active: TelemetryWindowKey;
}) {
  const rows = useMemo(
    () => pickFigures(summary, active, 'Workspace', 'Selected', WORKSPACE_TELEMETRY_PICKS),
    [summary, active],
  );
  const against = previousSpanLabel(summary, active);
  return (
    <section aria-labelledby="workspace-controls">
      <h2
        id="workspace-controls"
        className="mt-8 text-lg font-semibold text-slate-900 dark:text-slate-100"
      >
        Explorer Controls
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        The Explorer&apos;s newer controls on liveworkspace.app, in the{' '}
        {windowLabel(active).toLowerCase()}
        {against ? `, against ${against}` : ''}.
      </p>
      <div className={`${CARD} mt-4 p-5`}>
        {rows.every((r) => r.now === 0 && r.before === 0) ? (
          <CompactEmptyState
            icon={<SparkGlyph />}
            title="Nothing used yet"
            description="None of these controls has been used in the window."
          />
        ) : (
          <PickTable caption="Each control used" rows={rows} names={NAMES} />
        )}
      </div>
    </section>
  );
}
