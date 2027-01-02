// Limits that are no more, for what was deployed or opened before they went (subscription.md "Tiers and limits"). Each is
// still answered, on for every tier, as an older app reads a missing one as its own number for the tier: Free's no.

const RETIRED = {
  /** A rating scale of one's own in livemanage, Pro's until it became free for everyone. */
  ownRatingScale: true,
} as const;

/** A tier's limits with the retired ones beside them. */
export const withRetired = <T extends object>(limits: T): T => ({ ...RETIRED, ...limits });

/** Whether `value` names a limit that is no more: an older page may still send one. */
export const isRetiredLimit = (value: unknown): boolean =>
  typeof value === 'string' && Object.hasOwn(RETIRED, value);
