// What each role is sent of a site's publish status (docs/specs/040-publishing/blueprints/publish-api.md "Doors"):
// domain set-up and what the owner's plan includes are the owner's alone, and someone who only reads the panel (a
// Participant) hears of a custom domain once it is Live, when it is where the site is.
import type { DomainStatus, PublishStatus } from '@livesites/api-schema/publish';

const withoutSetUp = (domain: DomainStatus): DomainStatus => ({
  ...domain,
  records: [],
  detail: null,
  releasesAt: null,
});

export function statusFor(
  status: PublishStatus,
  access: { edit: boolean; manage: boolean },
): PublishStatus {
  if (access.manage) return status;
  const { domain } = status;
  return {
    ...status,
    domain: domain && (access.edit || domain.state === 'live') ? withoutSetUp(domain) : null,
    customDomains: { ...status.customDomains, included: null },
    badge: { ...status.badge, canHide: false },
    // What a rule's publish did is an Editor's to hear.
    ...(access.edit ? {} : { stopped: undefined, republished: undefined }),
  };
}
