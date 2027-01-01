'use client';

import { HeaderHelpLink } from '@liveworkspace/ui';
import { helpArticleHref, helpArticleTelemetryId, type HelpArticleKey } from '@/lib/help-articles';
import { track } from '@/lib/telemetry';

const TITLES: Readonly<Record<HelpArticleKey, string>> = {
  explorerPanel: 'The Explorer',
  assignedActions: 'Actions',
  sharing: 'Before You Share a Person',
  roles: 'Who Can Do What',
  automations: 'Automations',
  offline: 'Offline Mode',
  records: 'Records About People',
  firstPerson: 'Add Your First Person',
  summaryEmail: 'The Summary Email',
  exportPerson: 'Export',
  logCatchup: 'Log a Catchup',
  actionList: 'The Action List',
  reminders: 'Reminders',
  nextCatchup: 'The Next Catchup',
  startReview: 'Start a Review',
  scales: 'Rating Scales',
  performance: 'Performance Entries',
  meetings: 'Meetings and Comments',
  details: 'A Person’s Details',
  files: 'Files From Other Apps',
  journeys: 'Journeys',
  style: 'Style',
};

export function HelpArticleLink({
  article,
  label,
}: {
  article: HelpArticleKey;
  title?: string;
  description?: string;
  /** Its words, for a link in a line of text; none draws the icon a header holds. */
  label?: string;
}) {
  const href = helpArticleHref(article);
  const onClick = () => track('UI', 'Opened', helpArticleTelemetryId(article));
  if (!label)
    return (
      <HeaderHelpLink
        href={href}
        title={TITLES[article]}
        description="Read how it works."
        onClick={onClick}
      />
    );
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      onClick={onClick}
      className="relative text-sm font-medium text-brand-700 underline underline-offset-2 touch-target-y dark:text-brand-400"
    >
      {label}
    </a>
  );
}
