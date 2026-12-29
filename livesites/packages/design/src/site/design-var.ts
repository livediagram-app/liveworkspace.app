// The custom property a section's Design background names (site-designs.ts): one per design and setting, shared by
// every box that wears it, so a section's own rules never hold the theme's colours. Pure.
import { PAGE_DESIGN_BY_ID, hashKey } from '@liveworkspace/page-designs';
import type { SiteDesign, SiteFill } from './types';

export type SiteDesignFill = Extract<SiteFill, { kind: 'design' }>;

/** Whether a design can move. */
export const siteDesignAnimates = (id: SiteDesign): boolean =>
  PAGE_DESIGN_BY_ID[id].animates === true;

/** The custom property a design's pictures sit in. */
export function designVar(fill: SiteDesignFill): string {
  const moving = fill.moving && siteDesignAnimates(fill.design);
  return `--ls-dz-${hashKey(`${fill.design}|${fill.variant ?? ''}|${fill.intensity ?? ''}|${moving ? 1 : 0}`)}`;
}
