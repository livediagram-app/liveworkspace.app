'use client';
// What needs the site's people now (docs/specs/040-publishing/site-dashboard.md "Needs You"), for the sidebar's count and the
// card beside it: the site's own problems, its links that are gone, its stopped publishes and its new answers.
import { useMemo } from 'react';
import { usePublishState } from '@/components/publish/publish-store';
import { useEnquiriesWho, useForms } from '@/components/enquiries/enquiries-store';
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
  const who = useEnquiriesWho();
  const { forms } = useForms(who);
  const dead = useDashboard((s) => s.dead);
  const answers = useDashboard((s) => s.answers);
  const settled = useDashboard((s) => s.settled);
  const signedIn = usePublishState((s) => s.status?.can.signedIn === true);
  const items = useMemo(
    () =>
      site
        ? [
            ...siteProblems(site, { status, gone: dead?.links ?? [], forms }),
            ...newAnswers(answers?.forms ?? [], who !== null),
          ]
        : [],
    [site, status, dead, answers, forms, who],
  );
  const unchecked = !signedIn ? 'guest' : answers === null || dead === null ? 'failed' : null;
  return { items, checking: signedIn && !settled, unchecked };
}
