'use client';
// Let It Run Itself, in the Publish panel (docs/specs/013-workspace/automations.md "Offered where it helps"): once the site
// is live with nothing waiting, nothing to fix and nothing on a date, two or three rules that look after it from here.
import { useMemo, useState } from 'react';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { useKnownForms } from '@/components/enquiries/enquiries-store';
import { publishContents } from '@/components/publish/publish-checks';
import { closePublish } from '@/components/publish/publish-store';
import { PanelHeading } from '@/components/publish/publish-ui';
import { useSite } from '@/components/site/useSite';
import { OfferRows } from './OfferRows';
import { useOffers } from './use-offers';

/** Whether a closure for the holidays is what most sites are about to want: October to December. */
export const holidaysAhead = (now: Date): boolean => now.getMonth() >= 9;

/** Nothing waits, is stopped, is asked about or is on a date: the panel has room, and the person an eye, for this. */
export const allQuiet = (status: PublishStatus): boolean =>
  status.state === 'live' &&
  (status.changes ?? 0) === 0 &&
  !status.timed?.length &&
  !status.asks?.some((a) => a.state === 'waiting') &&
  !status.stopped?.length &&
  status.skipped.length === 0;

export function PublishOffers({ status }: { status: PublishStatus }) {
  const offers = useOffers();
  const { site } = useSite();
  const [holidays] = useState(() => holidaysAhead(new Date()));
  // Where each form's answers go, as What Gets Published above has read it: nothing is asked twice.
  const forms = useKnownForms(offers?.siteId);
  const clean = useMemo(
    () => !!site && publishContents(site, forms).notes.length === 0,
    [site, forms],
  );
  if (!offers || !clean || !allQuiet(status)) return null;
  const first = holidays ? 'holidays' : (offers.suggested[0] ?? 'holidays');
  const shown = offers.of([first, 'publish-friday', 'tell-me-live']);
  if (!shown.length) return null;
  return (
    <section aria-labelledby="publish-offers" className="flex flex-col gap-2.5">
      <PanelHeading id="publish-offers">Let It Run Itself</PanelHeading>
      <OfferRows
        label="Let It Run Itself"
        offers={shown}
        onOpen={(t) => {
          closePublish();
          offers.open(t);
        }}
      />
    </section>
  );
}
