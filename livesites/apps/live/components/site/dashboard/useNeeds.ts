'use client';
// What needs the site's people now (docs/specs/040-publishing/site-dashboard.md "Needs You"), for the sidebar's count and the
// card beside it: the site's own problems, its links that are gone, its stopped publishes and its new answers.
import { useMemo } from 'react';
import { usePublishState } from '@/components/publish/publish-store';
import { useContactReach } from '@/components/publish/useContactReach';
import { usePublishStatus } from '@/components/publish/usePublishStatus';
import { useSite } from '../useSite';
import { newAnswers, siteProblems, type NeedsItem } from './dashboard-problems';
import { useDashboard } from './dashboard-store';

export function useNeeds(): {
  items: readonly NeedsItem[];
  checking: boolean;
  /** Why the answers and links were never looked at, so no all clear speaks for them; null when they were. */
  unchecked: 'guest' | 'failed' | null;
} {
  const { site } = useSite();
  const status = usePublishStatus();
  const unreached = useContactReach(site);
  const dead = useDashboard((s) => s.dead);
  const answers = useDashboard((s) => s.answers);
  // Once the visits have been answered, or refused, so have these been asked for: what never came is not waited on.
  const asked = useDashboard((s) => s.visits !== null || s.visitsError !== null);
  const signedIn = usePublishState((s) => s.status?.can.signedIn === true);
  const items = useMemo(
    () =>
      site
        ? [
            ...siteProblems(site, { status, gone: dead?.links ?? [], unreached }),
            ...newAnswers(answers?.forms ?? []),
          ]
        : [],
    [site, status, dead, answers, unreached],
  );
  const unchecked = !signedIn ? 'guest' : answers === null || dead === null ? 'failed' : null;
  return { items, checking: signedIn && !asked, unchecked };
}
