import { proOn } from '@liveworkspace/subscription-ui/flag';

// What the pages say about Free and Pro (livemanage/docs/specs/013-workspace/limits.md). Limits apply only while Pro is
// on, so a build without it names no plan.
export const PRO = proOn();

export const REVIEWS_PLAN = PRO
  ? ' The free plan holds two reviews for each person, and Pro lifts that.'
  : '';
export const SCALE_PLAN = PRO ? ' Changing the scale is part of Pro.' : '';
export const PRICE = PRO
  ? 'Free for any number of people and records. Pro adds rating scales of your own and more than two reviews a person'
  : 'Free to use, with a free account';
