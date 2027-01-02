// What needs the site's people (docs/specs/040-publishing/site-dashboard.md "Needs You"): problems first, then new
// answers, each in a bold line, a grey line and one button. From the site as it is now, so a fix goes as it is made. Pure.
import type { PublishStatus } from '@livesites/api-schema/publish';
import type { DeadLink, FormAnswers } from '@livesites/api-schema/site-visits';
import {
  isChromeSlot,
  pagesWithOwnPicture,
  sectionRoot,
  type Site,
  type SiteLink,
  type SiteNode,
} from '@livesites/design/site';
import { isPlaceholderLink } from '@livesites/templates/site';
import {
  ENQUIRIES_WAITING,
  publishContents,
  type FormSends,
} from '@/components/publish/publish-checks';
import { countWords } from './dashboard-model';

export type NeedsTarget = { pageId: string; sectionId: string; nodeId?: string };

export type NeedsAction =
  | { kind: 'show'; target: NeedsTarget }
  | { kind: 'page'; pageId: string }
  | { kind: 'picture' }
  | { kind: 'publish' }
  | { kind: 'plan'; planId: string; tabId?: string }
  /** Enquiries, at one form's (marked seen as it opens) or at all that wait. */
  | { kind: 'enquiries'; sectionId?: string }
  | { kind: 'seen'; sectionId: string };

export type NeedsIcon = 'link' | 'title' | 'picture' | 'alt' | 'section' | 'publish' | 'answers';

export type NeedsItem = {
  key: string;
  icon: NeedsIcon;
  title: string;
  line: string;
  action: NeedsAction;
  /** The page it is on, for the page's own "to fix" tag; none for the site's or an answer's. */
  pageId?: string;
};

export const ACTION_WORDS: Record<NeedsAction['kind'], string> = {
  show: 'Show Me',
  page: 'Name Page',
  picture: 'Choose Picture',
  publish: 'See Why',
  plan: 'Open Plan',
  enquiries: 'See Enquiries',
  seen: 'Mark as Seen',
};

const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

/** The path of a link typed as an address on this site (`/menu?x#y`), or null for any other. */
function ownPath(url: string): string | null {
  if (!url.startsWith('/') || url.startsWith('//')) return null;
  const end = url.search(/[?#]/);
  const path = end === -1 ? url : url.slice(0, end);
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
}

export function siteProblems(
  site: Site,
  {
    status = null,
    gone = [],
    forms = [],
  }: {
    status?: PublishStatus | null;
    gone?: readonly DeadLink[];
    forms?: readonly FormSends[];
  } = {},
): NeedsItem[] {
  const pages = new Map(site.pages.map((p) => [p.id, p]));
  const home = site.pages.find((p) => p.route === '/') ?? site.pages[0];
  if (!home) return [];
  const nameOf = (pageId: string) => {
    const p = pages.get(pageId);
    return p?.title.trim() || p?.route || 'a page';
  };
  const routes = site.pages.map((p) => p.route);
  const reaches = (path: string) =>
    routes.includes(path) ||
    routes.some((r) => {
      const at = r.indexOf('/[slug]');
      return at !== -1 && path.startsWith(`${r.slice(0, at)}/`);
    });
  const sections = new Set(site.sections.map((s) => s.id));
  const dead = new Map(gone.map((d) => [d.url, d.why]));
  const out: NeedsItem[] = [];

  /** Why a link goes nowhere, in words, or null when it goes somewhere. */
  const nowhere = (link: SiteLink): string | null => {
    if (link.kind === 'page')
      return pages.has(link.pageId) ? null : 'The page it goes to was deleted';
    if (link.kind === 'section')
      return sections.has(link.sectionId) ? null : 'The section it goes to was deleted';
    if (link.kind !== 'url') return null;
    const path = ownPath(link.url);
    if (path !== null) return reaches(path) ? null : `${path} isn’t a page of this site`;
    const why = dead.get(link.url);
    if (!why) return null;
    return why === 'no_site'
      ? `${hostOf(link.url)} can’t be found`
      : `The page it goes to on ${hostOf(link.url)} is gone`;
  };

  const undescribed: NeedsTarget[] = [];
  const placeholders: NeedsTarget[] = [];
  for (const section of site.sections) {
    const pageId = isChromeSlot(section.pageId) ? home.id : section.pageId;
    if (!pages.has(pageId)) continue;
    const root = sectionRoot(site, section);
    const where = isChromeSlot(section.pageId)
      ? section.kind === 'footer'
        ? 'in the footer'
        : 'in the header'
      : `on ${nameOf(pageId)}`;
    const walk = (node: SiteNode) => {
      const target: NeedsTarget = {
        pageId,
        sectionId: section.id,
        ...(node.id === root.id ? {} : { nodeId: node.id }),
      };
      const { link } = node.props;
      if (link) {
        const why = nowhere(link);
        if (why)
          out.push({
            key: `link:${section.id}:${node.id}`,
            icon: 'link',
            title: `A link ${where} no longer works`,
            line: why,
            action: { kind: 'show', target },
            pageId,
          });
        else if (isPlaceholderLink(link)) placeholders.push(target);
      }
      if (node.type === 'image' && node.props.src && !(node.props.alt ?? '').trim())
        undescribed.push(target);
      for (const child of node.children ?? []) walk(child);
    };
    walk(root);
  }

  for (const p of site.pages)
    if (!p.title.trim())
      out.push({
        key: `title:${p.id}`,
        icon: 'title',
        title: `The page at ${p.route} has no title`,
        line: 'Search results, tabs and the menu have nothing to call it',
        action: { kind: 'page', pageId: p.id },
        pageId: p.id,
      });

  const bare = site.pages.length - pagesWithOwnPicture(site).length;
  if (!site.settings.socialImage && bare > 0)
    out.push({
      key: 'social',
      icon: 'picture',
      title: 'No social picture',
      line:
        bare === site.pages.length && bare > 1
          ? `Shared links to all ${bare} pages show words only`
          : `Shared links to ${bare === 1 ? (site.pages.length === 1 ? 'your site' : '1 page') : `${bare} pages`} show words only`,
      action: { kind: 'picture' },
    });

  // Connected sections with nothing in them and forms sent to nobody, in What Gets Published's own words.
  for (const note of publishContents(site, forms).notes) {
    if (note.code === ENQUIRIES_WAITING)
      out.push({
        key: 'enquiries',
        icon: 'answers',
        title: note.message.split('. ')[0]!,
        line: 'They are kept, not sent. Send them on by hand, or see why',
        action: { kind: 'enquiries' },
      });
    if (!SECTION_NOTES[note.code] || !note.nodeId) continue;
    const section = site.sections.find((s) => sectionRoot(site, s).id === note.nodeId);
    if (!section) continue;
    const pageId = isChromeSlot(section.pageId) ? home.id : section.pageId;
    out.push({
      key: `${note.code}:${section.id}`,
      icon: 'section',
      title: SECTION_NOTES[note.code]!(nameOf(pageId)),
      line: note.message,
      action: { kind: 'show', target: { pageId, sectionId: section.id } },
      pageId,
    });
  }

  if (placeholders.length > 0)
    out.push({
      key: 'placeholders',
      icon: 'link',
      title:
        placeholders.length === 1
          ? 'A social link still needs your page'
          : `${placeholders.length} social links still need your pages`,
      line: 'They go to the social site’s own home page',
      action: { kind: 'show', target: placeholders[0]! },
      ...(placeholders.length === 1 ? { pageId: placeholders[0]!.pageId } : {}),
    });

  if (undescribed.length > 0)
    out.push({
      key: 'alt',
      icon: 'alt',
      title:
        undescribed.length === 1
          ? `A picture on ${nameOf(undescribed[0]!.pageId)} has no description`
          : `${undescribed.length} pictures have no description`,
      line: 'People who listen to the page can’t tell what they show',
      action: { kind: 'show', target: undescribed[0]! },
      ...(undescribed.length === 1 ? { pageId: undescribed[0]!.pageId } : {}),
    });

  for (const stop of status?.stopped ?? [])
    out.unshift({
      key: `stopped:${stop.ruleId ?? stop.rule}`,
      icon: 'publish',
      title: `${stop.rule || 'An automatic publish'} didn’t go live`,
      line: stop.message,
      action: { kind: 'publish' },
    });
  return out;
}

const SECTION_NOTES: Record<string, ((page: string) => string) | undefined> = {
  connected_unlinked: (page) => `A section on ${page} has nothing connected`,
  contact_unsent: (page) => `The form on ${page} isn’t sent to anyone`,
};

const KEPT_IN: Record<FormAnswers['kind'], (f: FormAnswers) => string> = {
  form: (f) => `${countWords(f.total, 'answer')} in ${f.name || 'its plan'}`,
  contact: (f) => `${countWords(f.total, 'answer')} so far`,
};

const formName = (f: FormAnswers) => (f.kind === 'form' && f.name ? f.name : 'Contact Form');

/** Each form with answers this person has not seen. `mayRead`: they may open Enquiries. */
export function newAnswers(forms: readonly FormAnswers[], mayRead = true): NeedsItem[] {
  return forms
    .filter((f) => f.unseen > 0)
    .map((f) => ({
      key: `answers:${f.sectionId}`,
      icon: 'answers' as const,
      title: `${formName(f)}, ${countWords(f.unseen, 'new answer')}`,
      line: KEPT_IN[f.kind](f),
      action:
        f.kind === 'form' && f.planId
          ? { kind: 'plan' as const, planId: f.planId, ...(f.tabId ? { tabId: f.tabId } : {}) }
          : f.kind === 'contact' && mayRead
            ? { kind: 'enquiries' as const, sectionId: f.sectionId }
            : { kind: 'seen' as const, sectionId: f.sectionId },
    }));
}

/** "38 answers so far, in Order Form and Contact Form", under an all clear; null with none. */
export function answersSoFar(forms: readonly FormAnswers[]): string | null {
  const total = forms.reduce((n, f) => n + f.total, 0);
  return total > 0 ? `${countWords(total, 'answer')} so far, all seen.` : null;
}

/** How many problems each page has. */
export function fixesByPage(items: readonly NeedsItem[]): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  for (const i of items) if (i.pageId) out.set(i.pageId, (out.get(i.pageId) ?? 0) + 1);
  return out;
}
