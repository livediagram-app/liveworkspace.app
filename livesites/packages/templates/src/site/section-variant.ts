// One way a section kind's content is laid out (docs/specs/030-site/section-library.md "Variants").
import type { SectionKind, SiteNode } from '@livesites/design/site';
import type { SectionContent } from './section-content';

export type SectionVariant = {
  /** `<kind>.<name>`, stored on the section (`SiteSection.variant`). */
  id: string;
  kind: SectionKind;
  /** Its name in the library ("Split", "Index Rows"). Title Case. */
  label: string;
  /** One sentence on how it lays its content out, on its card in the category bar's flyout (at most 60 characters). */
  blurb: string;
  /** What it is good for, for an agent choosing a layout (at most 70 characters; layout-facts.ts). Written by hand:
   *  every other fact list_site_layouts gives is read from the layout itself. */
  goodFor: string;
  /** Drawn over a background picture or video built from the section's picture (section-library.md "Over a
   *  picture"): Swap Layout moves the picture between the background and an Image (./section-backdrop.ts). */
  backdrop?: true;
  /** Its tree for the content: a `section` root, every colour a theme token, every size a style or space token. */
  build: (content: SectionContent) => SiteNode;
};
