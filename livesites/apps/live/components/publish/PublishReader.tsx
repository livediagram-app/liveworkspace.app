'use client';

// The Publish panel to someone who only reads it (docs/specs/040-publishing/publishing.md "What a Participant reads"):
// where the site is on the web, how it looks there, how fast it is and when it was published, from the panel's own
// parts. What a part can't say read-only is left out whole: a run's progress, what to fix, domain set-up, the plan.
import type { PublishStatus } from '@livesites/api-schema/publish';
import { CustomDomainSection } from './CustomDomainRow';
import { PublishAddresses } from './PublishAddresses';
import { PublishHistory } from './PublishHistory';
import { PublishOverview } from './PublishOverview';
import { PublishSpeed } from './PublishSpeed';
import { SitePictures } from './pictures/SitePictures';
import { TimedSections } from '../timed/TimedSections';

const nothing = () => {};

/** `status` is a reader's (lib/publish-access.ts readerStatus): no `can`, and a domain only once it is Live. */
export function PublishReader({ status }: { status: PublishStatus }) {
  const published = status.state !== 'never';
  return (
    <div data-publish-reader="" className="flex flex-col gap-7 pt-1 pb-2">
      <PublishOverview status={status} running={false} reader />
      {published ? <PublishAddresses status={status} /> : null}
      <CustomDomainSection status={status} onUpgrade={nothing} />
      <SitePictures status={status} />
      <TimedSections status={status} />
      {published && status.liveBuild ? (
        <PublishSpeed build={status.liveBuild} showFixes={false} />
      ) : null}
      {published ? (
        <PublishHistory
          history={status.history}
          liveBuildId={status.state === 'live' ? (status.liveBuild?.id ?? null) : null}
          canPublish={false}
          locked={false}
        />
      ) : null}
    </div>
  );
}
