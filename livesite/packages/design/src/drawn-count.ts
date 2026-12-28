// What a tab has to draw (docs/specs/006-design/design-snapshots.md "Site tabs"), stored as `tabs.element_count`: an
// empty tab is never asked for a picture. Its elements and its form, as every product with Form tabs counts them
// (@liveworkspace/model-core/drawn-count), less a section's comment hosts, which are never drawn, plus a site's
// sections, which are what a site tab draws.
import { drawnCountWithForm } from '@liveworkspace/model-core/drawn-count';
import { isSectionThreadHost } from './site/section-threads';
import type { Element } from './element-union';

export { drawnCountOfData } from '@liveworkspace/model-core/drawn-count';

export function drawnCount(tab: { elements?: unknown; form?: unknown; site?: unknown }): number {
  const elements = Array.isArray(tab.elements) ? (tab.elements as Element[]) : [];
  const hosts = elements.filter((el) => isSectionThreadHost(el)).length;
  const site = tab.site as { sections?: unknown } | null | undefined;
  const sections = site && Array.isArray(site.sections) ? site.sections.length : 0;
  return drawnCountWithForm(tab) - hosts + sections;
}
