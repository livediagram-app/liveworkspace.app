// The Tab type (docs/specs/006-site/site-structure.md): the shared model's tab over a site's elements and pages, and
// the site it is.
import type { Tab as SharedTab } from '@liveworkspace/design-model';
import type { Element } from './element-types';
import type { Page } from './page';
import type { Site } from './site/types';

export type Tab = SharedTab<Element, Page> & {
  // The site this tab is (docs/specs/030-site/site-model.md): its pages, sections, theme and settings. A tab with one
  // is a site tab, drawn at the three breakpoints; absent on a tab drawn as the fork drew it.
  site?: Site;
};
