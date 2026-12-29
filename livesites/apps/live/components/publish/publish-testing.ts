// A status to start each panel test from: a live site with three changes, for an owner with Pro.
import type { PublishStatus } from '@livesites/api-schema/publish';

export const liveStatus = (over: Partial<PublishStatus> = {}): PublishStatus => ({
  state: 'live',
  address: {
    name: 'harbour-and-hearth',
    host: 'harbour-and-hearth.livesites.app',
    freeUrl: 'https://www.livesites.app/live/harbour-and-hearth/',
    url: 'https://www.livesites.app/live/harbour-and-hearth/',
  },
  liveBuild: null,
  changes: 3,
  history: [],
  domain: null,
  customDomains: { available: true, included: true },
  can: { publish: true, manage: true, signedIn: true },
  badge: { shown: true, canHide: true },
  suggestion: 'harbour-and-hearth',
  sitesDomain: 'livesites.app',
  freeAddressBase: 'https://www.livesites.app/live/',
  skipped: [],
  ...over,
});
