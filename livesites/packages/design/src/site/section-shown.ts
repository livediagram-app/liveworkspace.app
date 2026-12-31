// A whole section shown or hidden on every device (docs/specs/013-workspace/automations.md "Show or Hide a Section"):
// what a rule does to the Visibility switches a person sets one device at a time, so the two never disagree. Pure.

import { resolveProps, setPropsAt } from './breakpoints';
import { updateSectionTree } from './edit';
import { sectionRoot } from './tree';
import type { OverrideBreakpoint, Site, SiteNode, SiteSection } from './types';

const BELOW = ['tablet', 'phone'] as const;

/** Whether visitors see nothing of the section on any device. */
export function sectionHidden(site: Pick<Site, 'components'>, section: SiteSection): boolean {
  const root = sectionRoot(site, section);
  return root.props.hidden === true && BELOW.every((bp) => resolveProps(root, bp).hidden === true);
}

/** The devices the section is switched off on by itself, while Desktop shows it: what showing it again leaves off. */
export const hiddenBelow = (
  site: Pick<Site, 'components'>,
  section: SiteSection,
): OverrideBreakpoint[] => {
  const root = sectionRoot(site, section);
  return root.props.hidden === true
    ? []
    : BELOW.filter((bp) => resolveProps(root, bp).hidden === true);
};

function withShown(root: SiteNode, show: boolean, except: readonly OverrideBreakpoint[]): SiteNode {
  let next = root;
  if ((next.props.hidden === true) === show)
    next = setPropsAt(next, 'desktop', { hidden: show ? undefined : true });
  // Tablet before Phone, which reads its cascade.
  for (const bp of BELOW) {
    const off = !show || except.includes(bp);
    if ((resolveProps(next, bp).hidden === true) !== off)
      next = setPropsAt(next, bp, { hidden: off });
  }
  return next;
}

/** The site with the section shown on every device but `except`, or hidden on all of them; the same site when it
 *  already is. A section that shows a component changes the component, as its switch does. */
export const setSectionShown = (
  site: Site,
  sectionId: string,
  show: boolean,
  except: readonly OverrideBreakpoint[] = [],
): Site => updateSectionTree(site, sectionId, (root) => withShown(root, show, except));

const NAME_MAX = 60;

/** A section as a list of them names it: its own name, else its first heading's words, else its kind. */
export function sectionTitle(site: Pick<Site, 'components'>, section: SiteSection): string {
  const root = sectionRoot(site, section);
  const said = root.name?.trim() || headingOf(root) || section.kind;
  const text = said.charAt(0).toUpperCase() + said.slice(1);
  return text.length > NAME_MAX ? `${text.slice(0, NAME_MAX - 1).trimEnd()}…` : text;
}

// The words of its first heading, else of its first text: the small line over a heading comes first in most layouts and
// says less.
const HEADINGS: ReadonlySet<string> = new Set(['display', 'h1', 'h2', 'h3']);
function headingOf(root: SiteNode): string {
  let first = '';
  const walk = (node: SiteNode): string => {
    const words = node.type === 'text' ? node.props.text?.replace(/\s+/g, ' ').trim() : '';
    if (words && HEADINGS.has(node.props.textStyle ?? '')) return words;
    if (words) first ||= words;
    for (const child of node.children ?? []) {
      const found = walk(child);
      if (found) return found;
    }
    return '';
  };
  return walk(root) || first;
}
