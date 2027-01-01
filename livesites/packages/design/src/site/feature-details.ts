// Where a Features item's detail (a date, a price) sits (docs/specs/030-site/section-library.md "A feature's subtitle and
// detail"): over its title, at the end of the title's line, or in a column of its own.
export const FEATURE_DETAILS = ['above', 'beside', 'column'] as const;
export type FeatureDetails = (typeof FEATURE_DETAILS)[number];
