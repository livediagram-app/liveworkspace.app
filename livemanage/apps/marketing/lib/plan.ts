import { proOn } from '@liveworkspace/subscription-ui/flag';

// What the pages say about Free and Pro (livemanage/docs/specs/013-workspace/limits.md). Limits apply only while Pro is
// on, so a build without it names no plan.
export const PRO = proOn();

export const REVIEWS_PLAN = PRO
  ? ' The free plan holds 2 performance reviews for each person, and Pro lifts that.'
  : '';
export const PRICE = PRO
  ? 'Free for any number of people and records. Pro lifts the limit of 2 performance reviews for each person'
  : 'Free to use, with a free account';
