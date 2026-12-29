// The checks before a publish (docs/specs/040-publishing/abuse.md "Checks before a publish", blueprint site-build.md
// "Checks"): what stops a build from going anywhere, and what only warns. Each problem is in the panel's words. Pure.

import { isConnected, trimEnd, type Site, type SiteNode } from '@livesites/design/site';
import type { ConnectedContent } from '@liveworkspace/connected-content';
import type { Tag } from '../html';
import { rootOf } from '../pictures';
import type { BuildProblem } from '../types';

/** One page's HTML over this is never fast (publishing.md "Limits"). */
export const MAX_PAGE_HTML_BYTES = 512 * 1024;

const PASSWORD = /\b(pass ?words?|pass ?codes?|pins?|passphrases?)\b/i;
const CARD =
  /\b(card ?numbers?|credit ?cards?|debit ?cards?|cvv2?|cvc2?|csc|security ?codes?|expiry|expiration|exp ?date|sort ?codes?|iban|account ?numbers?)\b/i;

/** Hrefs that run code: dropped from the build, with a warning. */
export const UNSAFE_HREF = /^\s*(javascript|data|vbscript):/i;

const BUILD_FILES = new Set(['/sitemap.xml', '/robots.txt', '/favicon.svg']);

/** Where a page is (`/menu`) for a sentence; the home page reads "the home page". */
export function pageWords(route: string): string {
  return route === '/' ? 'the home page' : route;
}

/** The internal path a link names (`/menu`), without its query or fragment, or null for any other link. */
export function internalPath(href: string): string | null {
  if (!href.startsWith('/') || href.startsWith('//')) return null;
  const query = href.search(/[?#]/);
  const path = query === -1 ? href : href.slice(0, query);
  return path.length > 1 ? trimEnd(path, '/') : '/';
}

/** A collection route's base (`/journal/[slug]` is `/journal`): up to its first `/[slug]`, found with indexOf rather
 *  than `/\/\[slug\].*$/`, which reran from each one. */
export function collectionBase(route: string): string {
  const at = route.indexOf('/[slug]');
  return at === -1 ? route : route.slice(0, at);
}

/** The problems with one rendered page's links and headings. `routes` is every route the build writes, `skipped`
 *  the collection routes it leaves out. */
export function checkLinksAndHeadings(
  route: string,
  tags: readonly Tag[],
  routes: ReadonlySet<string>,
  skipped: readonly string[],
): BuildProblem[] {
  const problems: BuildProblem[] = [];
  const where = pageWords(route);
  for (const tag of tags) {
    if (tag.closing || tag.name !== 'a') continue;
    const href = tag.attrs.get('href');
    if (href === undefined) continue;
    const nodeId = tag.attrs.get('data-node');
    if (UNSAFE_HREF.test(href)) {
      problems.push({
        code: 'link_unsafe',
        route,
        ...(nodeId ? { nodeId } : {}),
        message: `A link on ${where} runs code, so it was left out. Point it at a page or a web address.`,
        blocking: false,
      });
      continue;
    }
    const path = internalPath(href);
    if (path === null || routes.has(path) || BUILD_FILES.has(path) || path.startsWith('/_'))
      continue;
    const collection = skipped.some((s) => path.startsWith(collectionBase(s) + '/'));
    problems.push({
      code: 'link_broken',
      route,
      ...(nodeId ? { nodeId } : {}),
      message: collection
        ? `A link on ${where} goes to ${path}, which publishes once its connected content is set up.`
        : `A link on ${where} goes to ${path}, which isn't a page of this site. Point it at one of your pages.`,
      blocking: !collection,
    });
  }
  const h1s = tags.filter((t) => !t.closing && t.name === 'h1').length;
  if (h1s > 1)
    problems.push({
      code: 'h1_count',
      route,
      message: `${capitalise(where)} has ${h1s} main headings. Make one of them a smaller heading.`,
      blocking: false,
    });
  return problems;
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function walkFields(node: SiteNode, visit: (field: SiteNode) => void) {
  if (node.type === 'field') visit(node);
  for (const child of node.children ?? []) walkFields(child, visit);
}

/** Form fields a free address may not carry: passwords and card details (abuse.md "Checks before a publish"). Every
 *  field of every page's sections and the site-wide header and footer is read, from the model. */
export function checkFields(site: Site, routeOfPage: ReadonlyMap<string, string>): BuildProblem[] {
  const problems: BuildProblem[] = [];
  for (const section of site.sections) {
    const route =
      routeOfPage.get(section.pageId) ?? (section.pageId.startsWith('@') ? null : undefined);
    if (route === undefined) continue;
    walkFields(rootOf(site, section), (field) => {
      const words = [field.props.text, field.props.placeholder, field.name]
        .filter(Boolean)
        .join(' ');
      const label = (field.props.text || field.props.placeholder || 'a field').trim();
      const where = route === null ? 'every page' : pageWords(route);
      if (PASSWORD.test(words))
        problems.push({
          code: 'form_password',
          route,
          nodeId: field.id,
          message: `Published forms can't ask for passwords. Remove the ${label} field on ${where}.`,
          blocking: true,
        });
      else if (CARD.test(words))
        problems.push({
          code: 'form_card',
          route,
          nodeId: field.id,
          message: `Published forms can't ask for card details. Remove the ${label} field on ${where}.`,
          blocking: true,
        });
    });
  }
  return problems;
}

/** A connected form's questions a free address may not carry, as the site's own fields (connected-content.md "Forms"
 *  "Abuse"). */
export function checkConnectedFields(
  site: Site,
  connected: Readonly<Record<string, ConnectedContent>>,
  routeOfPage: ReadonlyMap<string, string>,
): BuildProblem[] {
  const problems: BuildProblem[] = [];
  for (const section of site.sections) {
    const content = connected[section.id];
    const route = routeOfPage.get(section.pageId);
    if (!isConnected(section) || content?.kind !== 'form' || route === undefined) continue;
    for (const f of content.fields) {
      if (f.type === 'content') continue;
      const words = [f.label, f.help, f.placeholder].filter(Boolean).join(' ');
      const kind = PASSWORD.test(words) ? 'password' : CARD.test(words) ? 'card' : null;
      if (!kind) continue;
      problems.push({
        code: kind === 'password' ? 'form_password' : 'form_card',
        route,
        message: `Published forms can't ask for ${kind === 'password' ? 'passwords' : 'card details'}. Remove the ${f.label} question from ${content.name || 'the form'} in liveplanner, or disconnect the form on ${pageWords(route)}.`,
        blocking: true,
      });
    }
  }
  return problems;
}
