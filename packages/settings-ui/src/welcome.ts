// The pieces of Settings the welcome (liveworkspace/docs/specs/003-accounts/onboarding.md) reuses, as their own entry
// so the welcome's chunk loads these, never the Settings panel: the time zone list, turning push on for this browser
// with the Add to Home Screen steps for an iPhone, and the AI key errors' words.
export {
  browserTimeZone,
  zoneLabel,
  zoneOption,
  zoneOptions,
  type ZoneOption,
} from './profile/time-zones';
export {
  phoneSupport,
  readThisDevice,
  currentSubscription,
  type PhoneSupport,
} from './push/browser-push';
export { registerThisBrowser, type RegisterResult } from './push/register-browser';
export { phoneCopy } from './push/phone-copy';
export {
  thisBrowserGuide,
  type HomeScreenGuide as HomeScreenSteps,
} from './push/home-screen-guide';
export { HomeScreenGuide } from './push/HomeScreenGuide';
export type { PhoneHost, PushDeviceView } from './push/phone-host';
export { accountErrorMessage } from './account-panels/errors';
