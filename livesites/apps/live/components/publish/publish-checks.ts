// What Gets Published (docs/specs/040-publishing/publishing.md "The Publish panel" 5): the pages a publish sends and
// what the editor can already see would stop it or make the site worse, from the site as it is now. A heads-up, not
// the gate: the build's own checks still decide. Pure.
import type { FormState } from '@livesites/api-schema/enquiries';
import type { PublishProblem } from '@livesites/api-schema/publish';
import { isPlaceholderLink, kindLabel } from '@livesites/templates/site';
import {
  framedTree,
  isChromeSlot,
  isConnected,
  isConnectedKind,
  contactPage,
  isContactForm,
  sectionRoot,
  type FramedNode,
  type Site,
  type SiteNode,
} from '@livesites/design/site';

/** A note in the panel's words, shaped as a problem so Show Me finds its element as it finds a check's. */
export type PublishNote = PublishProblem;

export type PublishContents = {
  pages: number;
  /** "Home, Menu, About and 4 more". */
  pagesLine: string;
  /** Those that stop the publish first, then those that make the site worse. */
  notes: PublishNote[];
};

/** Page titles named before "and N more". */
const NAMED_PAGES = 3;

const where = (route: string) => (route === '/' ? 'the home page' : route);

/** A picture's address that is a link to another website, not one uploaded to livesites (the api's mediaIdOf). */
export function isRemotePicture(src: string | undefined): boolean {
  if (!src) return false;
  const a = src.trim();
  return /^https?:\/\//i.test(a) && !a.includes('/api/images/');
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function pagesLine(titles: readonly string[]): string {
  if (titles.length === 0) return 'No pages yet';
  const named = titles.slice(0, NAMED_PAGES).map((t) => t.trim() || 'Untitled');
  const rest = titles.length - named.length;
  if (rest === 0) {
    return named.length === 1 ? named[0]! : `${named.slice(0, -1).join(', ')} and ${named.at(-1)!}`;
  }
  return `${named.join(', ')} and ${rest} more`;
}

type Found = { route: string; nodeId: string };

/** What the api knows of a Contact form's answers (docs/specs/040-publishing/enquiries.md). */
export type FormSends = Pick<FormState, 'section' | 'sends' | 'unsent'>;

/** What of a publish's notes no element on the page shows: it opens Enquiries instead. */
export const ENQUIRIES_WAITING = 'enquiries_waiting';

/** `forms`: where each form's answers go, once it is known and only for who may know it. */
export function publishContents(site: Site, forms: readonly FormSends[] = []): PublishContents {
  const unsent = new Set(forms.filter((f) => !f.sends).map((f) => f.section));
  const pages = site.pages.length;
  const notes: PublishNote[] = [];
  if (pages === 0) {
    notes.push({
      code: 'no_pages',
      route: null,
      message: 'The site has no pages yet. Add a page to publish it.',
      blocking: true,
    });
    return { pages, pagesLine: pagesLine([]), notes };
  }

  const routeOf = new Map(site.pages.map((p) => [p.id, p.route]));
  const home = site.pages.find((p) => p.route === '/')?.route ?? site.pages[0]!.route;
  const remote: Found[] = [];
  const undescribed: Found[] = [];
  const placeholders: Found[] = [];
  const seenRemote = new Set<string>();
  // Links' share pictures: one that can't be fetched is left out, where any other stops the publish.
  const leftOut = new Set<string>();
  const needed = new Set<string>();
  const walk = (node: SiteNode, route: string) => {
    // A social site's bare home page a footer line was built with, not yet the person's own page.
    if ((node.type === 'link' || node.type === 'button') && isPlaceholderLink(node.props.link))
      placeholders.push({ route, nodeId: node.id });
    if (node.type === 'image') {
      const src = node.props.src;
      if (isRemotePicture(src)) ((node as FramedNode).share ? leftOut : needed).add(src!);
      if (isRemotePicture(src) && !seenRemote.has(src!)) {
        seenRemote.add(src!);
        remote.push({ route, nodeId: node.id });
      }
      if (src && !(node.props.alt ?? '').trim()) undescribed.push({ route, nodeId: node.id });
    }
    if (
      node.props.bgSrc &&
      isRemotePicture(node.props.bgSrc) &&
      !seenRemote.has(node.props.bgSrc)
    ) {
      seenRemote.add(node.props.bgSrc);
      needed.add(node.props.bgSrc);
      remote.push({ route, nodeId: node.id });
    }
    for (const child of node.children ?? []) walk(child, route);
  };

  for (const section of site.sections) {
    const chrome = isChromeSlot(section.pageId);
    const route = chrome ? home : routeOf.get(section.pageId);
    if (route === undefined) continue;
    // As it is drawn, so a share picture is known as one.
    walk(framedTree(sectionRoot(site, section), section.variant), route);
    if (unsent.has(section.id) && isContactForm(site, section)) {
      const page = contactPage(site, section);
      notes.push({
        code: 'contact_unsent',
        route,
        nodeId: sectionRoot(site, section).id,
        message: `The form on ${chrome ? 'every page' : page} isn’t sent to anyone. Its answers are only kept in Enquiries.`,
        blocking: false,
      });
    }
    // A connected section left unconnected publishes its "Nothing to show yet" note to every visitor.
    if (isConnectedKind(section.kind) && !isConnected(section)) {
      notes.push({
        code: 'connected_unlinked',
        route,
        nodeId: sectionRoot(site, section).id,
        message: `The ${kindLabel(section.kind)} section on ${where(route)} isn’t connected yet, so visitors see “Nothing to show yet”. Connect it or remove it.`,
        blocking: false,
      });
    }
  }

  const waiting = forms.reduce((n, f) => n + f.unsent, 0);
  if (waiting > 0)
    notes.push({
      code: ENQUIRIES_WAITING,
      route: null,
      message:
        waiting === 1
          ? '1 answer is waiting in Enquiries. It was kept, not sent.'
          : `${waiting.toLocaleString('en')} answers are waiting in Enquiries. They were kept, not sent.`,
      blocking: false,
    });

  const one = (found: Found[]) => (found.length === 1 ? found[0]! : null);
  if (remote.length > 0) {
    const single = one(remote);
    const shares = [...leftOut].filter((src) => !needed.has(src)).length;
    const gone =
      shares === 0
        ? 'one that can’t be fetched stops the publish.'
        : shares === remote.length
          ? 'a link’s picture that can’t be fetched is left out.'
          : 'one that can’t be fetched stops the publish, unless it is a link’s own, which is left out.';
    notes.push({
      code: 'picture_remote',
      route: single?.route ?? null,
      ...(single ? { nodeId: single.nodeId } : {}),
      message: `${remote.length === 1 ? `A picture on ${where(single!.route)} is` : `${plural(remote.length, 'picture')} are`} linked from another website. ${remote.length === 1 ? 'It is' : 'They are'} copied as you publish; ${gone}`,
      blocking: false,
    });
  }
  if (undescribed.length > 0) {
    const single = one(undescribed);
    notes.push({
      code: 'alt_missing',
      route: single?.route ?? null,
      ...(single ? { nodeId: single.nodeId } : {}),
      message: single
        ? `A picture on ${where(single.route)} has no description for screen readers.`
        : `${plural(undescribed.length, 'picture')} have no description for screen readers.`,
      blocking: false,
    });
  }

  if (placeholders.length > 0) {
    const single = one(placeholders);
    notes.push({
      code: 'link_placeholder',
      route: single?.route ?? null,
      ...(single ? { nodeId: single.nodeId } : {}),
      message: single
        ? `A link on ${where(single.route)} still goes to a placeholder, a social site’s home page. Point it at your own page.`
        : `${plural(placeholders.length, 'link')} still go to a placeholder, a social site’s home page. Point them at your own pages.`,
      blocking: false,
    });
  }

  notes.sort((a, b) => Number(b.blocking) - Number(a.blocking));
  return { pages, pagesLine: pagesLine(site.pages.map((p) => p.title)), notes };
}
