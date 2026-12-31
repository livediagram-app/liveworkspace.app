// An agent's site changes applied to a tab (docs/specs/024-agents/site-for-agents.md "change_site"): each change in
// order over the site the ones before it left, through the editor's own edits (@livesites/design/site edit.ts and
// theme-edit.ts; @livesites/templates/site for the Section Library, Start a Site, Connect Content and Disconnect).
// Pure. A refused change stops the batch: nothing is written and the refusal names the change.
import {
  CONNECTED_KINDS,
  HOME_ROUTE,
  ROUTE_PROBLEM_TEXT,
  SITE_FOOTER,
  SITE_HEADER,
  SITE_LIMITS,
  addPage,
  checkRoute,
  deletePage,
  deleteSection,
  duplicatePage,
  duplicateSection,
  insertSection,
  isChromeSlot,
  isConnected,
  isConnectedKind,
  makeHome,
  movePage,
  parseSource,
  placeSection,
  resetNodeProp,
  sectionRoot,
  sectionsOf,
  setNodeProps,
  setPageSocialPicture,
  setTheme,
  splitMotion,
  updatePage,
  updateSectionTree,
  type NodeProps,
  type SectionSource,
  type Site,
  type SitePage,
  type SiteSection,
} from '@livesites/design/site';
import { isRecord, type Tab } from '@livesites/design';
import {
  SITE_TEMPLATES,
  buildSection,
  chromeContent,
  connectSection,
  disconnectSection,
  addSectionItem,
  duplicateSectionItem,
  fillFromSample,
  fillSection,
  groupItems,
  itemLimits,
  itemNoun,
  layoutsOf,
  moveSectionItem,
  removeSectionItem,
  makeStartSite,
  postsRouteProblem,
  sectionVariant,
  siteStartOf,
  swapSectionLayout,
  unknownSiteTemplateText,
  variantsOf,
  type DisconnectLinks,
  type GivenContent,
  type SectionContent,
} from '@livesites/templates/site';
import { parseDescribedSite, siteFromDescription } from '@livesites/templates/site/describe';
import type { SiteChange, SiteRefusal } from '@livesites/api-schema';
import { contentOf, fieldContent, givenOf, itemOf, propsOf } from './content';
import { changedIds } from './changed-ids';
import { linkNotDrawn, notDrawn } from './not-drawn';
import { conceptPatchOf, newConcept, withConcept } from './concept';
import {
  counted,
  groupOf,
  itemRefOf,
  itemWords,
  nodeOf,
  pageOf,
  pageToAddOn,
  sectionOf,
  type Added,
} from './refs';
import { SiteRefused } from './refused';
import { pictureAddress, settingsAfter } from './settings';
import { fixedContrast, themeAfter } from './theme';
import { setMedia, type FoundMedia } from './media';

export type SiteChangesOutcome = { tab: Tab; lines: string[] } | { refusal: SiteRefusal };

export type SiteChangeOptions = {
  /** Where a disconnected form's own page is (liveplanner's form link). */
  links: DisconnectLinks;
  /** What each set_media's link was found to be, by the change's place (./media.ts). */
  media?: ReadonlyMap<number, FoundMedia>;
};

type State = {
  site: Site | undefined;
  added: Added;
  lines: string[];
  links: DisconnectLinks;
  found?: FoundMedia | undefined;
};

function siteOf(state: State): Site {
  if (!state.site)
    throw new SiteRefused(
      'no_site',
      'This tab has no site yet: start one with { "op": "start", "template": ... } (or blank, or describe).',
    );
  return state.site;
}

/** A 1-based place, checked. */
function placeOf(v: unknown, field: string, max: number): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1)
    throw new SiteRefused('invalid_change', `${field} is a place: 1 is the first.`);
  return Math.min(v, Math.max(1, max));
}

function titleOf(v: unknown): string {
  if (typeof v !== 'string' || !v.trim())
    throw new SiteRefused('invalid_change', 'title is the page’s title, in words.');
  if (v.length > SITE_LIMITS.titleLength)
    throw new SiteRefused('too_long', `title holds ${SITE_LIMITS.titleLength} characters.`);
  return v.trim();
}

function routeProblem(route: string, site: Site, pageId: string) {
  const problem = checkRoute(route, site.pages, pageId);
  if (problem) throw new SiteRefused('route_invalid', `${route}: ${ROUTE_PROBLEM_TEXT[problem]}`);
}

function variantOf(id: unknown) {
  const v = typeof id === 'string' ? sectionVariant(id) : undefined;
  if (v) return v;
  const text = typeof id === 'string' ? id : '';
  const kind = text.split('.')[0]!;
  const same = kind ? variantsOf(kind as SiteSection['kind']) : [];
  throw new SiteRefused(
    'variant_unknown',
    same.length
      ? `No variant "${text}". ${kind} has ${same.map((x) => x.id).join(', ')}.`
      : `No variant "${text}". Kinds: header, hero, features, work, text, gallery, video, embed, testimonials, team, pricing, faq, contact, cta, logos, stats, footer, articles, docs, form, design, concept; each kind's variants are <kind>.<name> (the site view lists them).`,
  );
}

/** An agent's change never fills what a section lacks with its kind's sample ("Sample text"). */
const NO_SAMPLE = { sample: false } as const;

const layoutIds = (section: SiteSection) =>
  layoutsOf(section)
    .map((x) => x.id)
    .join(', ');

const where = (site: Site, pageId: string) =>
  pageId === SITE_HEADER
    ? 'the header'
    : pageId === SITE_FOOTER
      ? 'the footer'
      : (site.pages.find((p) => p.id === pageId)?.route ?? pageId);

function newSection(
  site: Site,
  input: { variant: unknown; content?: unknown },
  added: Added,
): Omit<SiteSection, 'pageId'> {
  const v = variantOf(input.variant);
  const given =
    input.content !== undefined && input.content !== null
      ? givenOf(site, input.content, added)
      : null;
  const chrome = chromeContent(site, v.kind);
  // A Concept Graphic's rows over its graphic's sample (./concept.ts).
  const concept = newConcept(v.kind, v.id, conceptPatchOf(input.content));
  if (!given && !chrome) return buildSection(v.id, concept ? { concept } : undefined);
  const said: SectionContent = { ...chrome, ...given?.content };
  // A header or footer in the place of the site's own is that one laid out again: what it lacked is left out, as a
  // swap leaves it, never filled from the sample.
  const content = chrome && hasChrome(site, v.kind) ? said : fillFromSample(v.kind, said);
  for (const part of given?.without ?? []) delete content[part];
  return buildSection(v.id, concept ? { ...content, concept } : content, { sample: false });
}

const hasChrome = (site: Site, kind: SiteSection['kind']) =>
  site.sections.some((s) => s.pageId === (kind === 'header' ? SITE_HEADER : SITE_FOOTER));

/** What a new section's line ends with: what it was given that its layout can't draw (./not-drawn.ts). */
const undrawn = (site: Site, input: { variant: unknown; content?: unknown }, added: Added) =>
  isRecord(input.content)
    ? notDrawn(variantOf(input.variant), contentOf(site, input.content, added))
    : '';

function needsRoom(site: Site, sections: number) {
  if (site.sections.length + sections > SITE_LIMITS.sections)
    throw new SiteRefused('limit', `A site holds at most ${SITE_LIMITS.sections} sections.`);
}

/** The section's words and pictures with what is given laid over them, and the end of its line: the ids of what is new
 *  and what is gone. */
function filled(
  site: Site,
  section: SiteSection,
  given: GivenContent,
): { site: Site; ids: string } {
  const v = section.variant ? sectionVariant(section.variant) : undefined;
  if (!v)
    throw new SiteRefused(
      'not_allowed',
      `Section ${section.id} was not made from the Section Library, so it has no layout to fill: change its nodes with set_node.`,
    );
  const next = updateSectionTree(site, section.id, (root) => fillSection(root, v, given));
  const now = next.sections.find((s) => s.id === section.id)!;
  return { site: next, ids: changedIds(sectionRoot(site, section), sectionRoot(next, now)) };
}

/** What is given to a section already there, each item's `id` made the item it names. */
function givenTo(site: Site, section: SiteSection, v: unknown, added: Added): GivenContent {
  const given = givenOf(site, v, added);
  const items = given.items.map((item) =>
    item.id === undefined
      ? item
      : { ...item, id: itemRefOf(site, section, item.id, 'items', added).id },
  );
  const named = items.flatMap((i) => (i.id === undefined ? [] : [i.id]));
  const twice = named.find((id, i) => named.indexOf(id) !== i);
  if (twice)
    throw new SiteRefused('invalid_change', `Two of content.items name the item ${twice}.`);
  return { ...given, items };
}

function sourceOf(section: SiteSection, input: unknown): SectionSource {
  const kind = section.kind;
  if (!isConnectedKind(kind))
    throw new SiteRefused(
      'not_allowed',
      `Section ${section.id} is a ${kind} section; connect a connected one (articles, docs, form, design, diagram, cards, deck or infographic: add_section "articles.<variant>" first).`,
    );
  if (!isRecord(input))
    throw new SiteRefused('source_invalid', 'source is the item’s link: { itemId, name, ... }.');
  const parsed = parseSource(kind, {
    show: 'latest',
    count: kind === 'cards' ? 12 : 3,
    pages: [],
    ...input,
    kind,
    app: CONNECTED_KINDS[kind],
  });
  if (!parsed)
    throw new SiteRefused(
      'source_invalid',
      {
        articles:
          'An articles source is { itemId, name, folder?, show: latest|grid|list|featured, count }.',
        docs: 'A docs source is { itemId, name, startTab? }.',
        form: 'A form source is { itemId, name, tabId, code (the form’s 22-character link code), submit? }.',
        design:
          'A design source is { itemId, name, tabId, pages: [up to 12 page ids], show: gallery|showcase }.',
        diagram:
          'A diagram source is { itemId, name, tabs: [1 to 12 tab ids], show: full|framed|split|gallery|zoom|tabs }.',
        cards:
          'A cards source is { itemId, name, board?, column?, type?, hideDone?, sort: board|title|date|newest|changed, count (0 to 100), slots?: { title|subtitle|price|badge|picture|date|body|link: a field id, or "" for none }, show: grid|list|menu|table|board|checklist|agenda }. For a sheet’s rows give sheet, with groupBy?, where? and is?, sortBy? and reverse? (column ids) in place of board, column, type, hideDone and sort.',
        deck: 'A deck source is { itemId, name, slide?, show: slideshow|filmstrip|grid|featured|stack|split }.',
        infographic:
          'An infographic source is { itemId, name, show: full|framed|split|scroll|gallery|lightbox }.',
      }[kind],
    );
  return parsed;
}

function pageWords(p: SitePage, sections: number) {
  return `${p.id} ${p.route} "${p.title}"${sections ? `, ${sections} section${sections === 1 ? '' : 's'}` : ''}`;
}

function applyOne(state: State, c: SiteChange, tab: Tab): void {
  const { added, lines } = state;
  switch (c.op) {
    case 'start': {
      if (state.site && c.replace !== true)
        throw new SiteRefused(
          'has_site',
          'This tab holds a site already: change it, or give replace: true to start over (its pages and sections go).',
        );
      const ways = [
        c.template !== undefined && c.described === undefined,
        c.blank === true,
        c.described !== undefined,
      ];
      if (ways.filter(Boolean).length !== 1)
        throw new SiteRefused('invalid_change', 'start takes one of template, blank or describe.');
      let site: Site;
      let said: string;
      if (c.described !== undefined) {
        if (typeof c.described !== 'string' || !parseDescribedSite(c.described))
          throw new SiteRefused(
            'described_unreadable',
            'The description could not be made into a site. Try other words.',
          );
        const base = c.template === undefined ? null : siteStartOf(c.template);
        site = siteFromDescription(
          c.described,
          base && 'template' in base ? base.template.id : SITE_TEMPLATES[0]!.id,
        );
        said = 'described';
      } else if (c.blank) {
        site = makeStartSite('blank', null, typeof c.name === 'string' ? c.name : tab.name);
        said = 'blank';
      } else {
        // A site template's id, the Blank Site's, or one of the fork's kinds as its alias (mcp-server.md §4.5).
        const start = siteStartOf(c.template);
        if (!start)
          throw new SiteRefused('template_unknown', unknownSiteTemplateText(String(c.template)));
        if ('blank' in start) {
          site = makeStartSite('blank', null, typeof c.name === 'string' ? c.name : tab.name);
          said = 'blank';
        } else {
          site = makeStartSite('template', start.template.id, null);
          said = `from template ${start.template.id}`;
        }
      }
      if (typeof c.name === 'string' && c.name.trim())
        site = {
          ...site,
          settings: { ...site.settings, name: c.name.trim().slice(0, SITE_LIMITS.nameLength) },
        };
      state.site = site;
      added.page = site.pages[0]!.id;
      lines.push(
        `+ site ${said} "${site.settings.name}": ${site.pages.length} pages, ${site.sections.length} sections`,
      );
      return;
    }
    case 'add_page': {
      let site = siteOf(state);
      const title = titleOf(c.title);
      const inputs = c.sections ?? [];
      if (!Array.isArray(inputs))
        throw new SiteRefused('invalid_change', 'sections is a list of { variant, content }.');
      needsRoom(site, inputs.length);
      // The page first, at its route, so its sections' buttons may link to it (by route or "@new").
      const out = addPage(site, title, []);
      if (!out.pageId)
        throw new SiteRefused('limit', `A site holds at most ${SITE_LIMITS.pages} pages.`);
      site = out.site;
      const id = out.pageId;
      if (c.route !== undefined) {
        if (typeof c.route !== 'string')
          throw new SiteRefused('invalid_change', 'route is a path such as /menu.');
        if (c.route === HOME_ROUTE) site = makeHome(site, id);
        else {
          routeProblem(c.route, site, id);
          site = updatePage(site, id, { route: c.route });
        }
      }
      added.page = id;
      const built = inputs.map((s) => {
        const sec = newSection(site, s, added);
        if (sec.kind === 'header' || sec.kind === 'footer')
          throw new SiteRefused(
            'not_allowed',
            'A page holds no header or footer: add one with add_section.',
          );
        return sec;
      });
      const left = inputs.map((s) => undrawn(site, s, added)).join('');
      for (const sec of built) site = insertSection(site, id, sec);
      if (c.nav === false) site = updatePage(site, id, { nav: false });
      if (c.at !== undefined) site = movePage(site, id, placeOf(c.at, 'at', site.pages.length) - 1);
      state.site = site;
      if (built.length) added.section = built[built.length - 1]!.id;
      lines.push(
        `+ page ${pageWords(
          site.pages.find((p) => p.id === id)!,
          built.length,
        )}${left}`,
      );
      return;
    }
    case 'set_page': {
      let site = siteOf(state);
      const page = pageOf(site, c.page, added);
      const said: string[] = [];
      if (c.title !== undefined) {
        site = updatePage(site, page.id, { title: titleOf(c.title) });
        said.push(`title "${c.title.trim()}"`);
      }
      if (c.home === true || c.route === HOME_ROUTE) {
        site = makeHome(site, page.id);
        said.push('home page');
      } else if (c.route !== undefined) {
        if (typeof c.route !== 'string')
          throw new SiteRefused('invalid_change', 'route is a path such as /menu.');
        if (page.route === HOME_ROUTE)
          throw new SiteRefused(
            'route_invalid',
            'The home page keeps /: make another page the home page (home: true) and this one takes a route of its own.',
          );
        routeProblem(c.route, site, page.id);
        site = updatePage(site, page.id, { route: c.route });
        said.push(`route ${c.route}`);
      }
      if (c.nav !== undefined) {
        site = updatePage(site, page.id, { nav: c.nav ? undefined : false });
        said.push(c.nav ? 'in the navigation' : 'left out of the navigation');
      }
      if (c.description !== undefined || c.noIndex !== undefined) {
        const current = site.pages.find((p) => p.id === page.id)!;
        const seo = { ...current.seo };
        if (c.description === null || c.description === '') delete seo.description;
        else if (c.description !== undefined) {
          if (
            typeof c.description !== 'string' ||
            c.description.length > SITE_LIMITS.descriptionLength
          )
            throw new SiteRefused(
              'too_long',
              `description holds ${SITE_LIMITS.descriptionLength} characters.`,
            );
          seo.description = c.description;
        }
        if (c.noIndex === true) seo.noIndex = true;
        else if (c.noIndex === false) delete seo.noIndex;
        site = updatePage(site, page.id, { seo });
        said.push('search settings');
      }
      if (c.socialImage !== undefined) {
        const src = pictureAddress(c.socialImage, 'socialImage');
        site = setPageSocialPicture(site, page.id, src);
        said.push(src ? 'a social picture of its own' : "the site's social picture");
      }
      if (!said.length)
        throw new SiteRefused(
          'invalid_change',
          'set_page changes nothing: give a field to change.',
        );
      state.site = site;
      const now = site.pages.find((p) => p.id === page.id)!;
      lines.push(`~ page ${now.id} ${now.route}: ${said.join(', ')}`);
      return;
    }
    case 'move_page': {
      const site = siteOf(state);
      const page = pageOf(site, c.page, added);
      const to = placeOf(c.to, 'to', site.pages.length);
      state.site = movePage(site, page.id, to - 1);
      lines.push(`~ page ${page.id} ${page.route} to place ${to}`);
      return;
    }
    case 'duplicate_page': {
      const site = siteOf(state);
      const page = pageOf(site, c.page, added);
      needsRoom(site, sectionsOf(site, page.id).length);
      const out = duplicatePage(site, page.id);
      if (!out.pageId)
        throw new SiteRefused('limit', `A site holds at most ${SITE_LIMITS.pages} pages.`);
      state.site = out.site;
      added.page = out.pageId;
      const copy = out.site.pages.find((p) => p.id === out.pageId)!;
      lines.push(
        `+ page ${pageWords(copy, sectionsOf(out.site, copy.id).length)} (a copy of ${page.route})`,
      );
      return;
    }
    case 'remove_page': {
      const site = siteOf(state);
      const page = pageOf(site, c.page, added);
      if (site.pages.length <= 1)
        throw new SiteRefused('not_allowed', 'A site keeps at least one page.');
      state.site = deletePage(site, page.id);
      const home = state.site.pages.find((p) => p.route === HOME_ROUTE);
      lines.push(
        `- page ${page.id} ${page.route} "${page.title}"${page.route === HOME_ROUTE && home ? `; ${home.title} is the home page now` : ''}`,
      );
      return;
    }
    case 'add_section': {
      const site = siteOf(state);
      needsRoom(site, 1);
      const section = newSection(site, c, added);
      const left = undrawn(site, c, added);
      const chrome =
        section.kind === 'header' ? SITE_HEADER : section.kind === 'footer' ? SITE_FOOTER : null;
      const pageId = chrome ?? pageToAddOn(site, c.page, added).id;
      const own = chrome ? 0 : sectionsOf(site, pageId).length;
      const index = c.at === undefined || chrome ? undefined : placeOf(c.at, 'at', own + 1) - 1;
      const replaced = chrome ? site.sections.some((s) => s.pageId === chrome) : false;
      state.site = insertSection(site, pageId, section, index);
      added.section = section.id;
      lines.push(
        `+ section ${section.id} ${section.variant} ${chrome ? (replaced ? `as ${where(site, chrome)}, its words kept` : `as ${where(site, chrome)}`) : `on ${where(site, pageId)}`}${left}`,
      );
      return;
    }
    case 'move_section': {
      const site = siteOf(state);
      const section = sectionOf(site, c.section, added);
      if (isChromeSlot(section.pageId))
        throw new SiteRefused(
          'not_allowed',
          'The header and footer sit on every page; they do not move.',
        );
      const pageId = c.page !== undefined ? pageOf(site, c.page, added).id : section.pageId;
      const count = sectionsOf(site, pageId).filter((s) => s.id !== section.id).length;
      const to = placeOf(c.to, 'to', count + 1);
      state.site = placeSection(site, section.id, pageId, to - 1);
      lines.push(`~ section ${section.id} to place ${to} on ${where(site, pageId)}`);
      return;
    }
    case 'duplicate_section': {
      const site = siteOf(state);
      const section = sectionOf(site, c.section, added);
      if (isChromeSlot(section.pageId))
        throw new SiteRefused('not_allowed', 'A site has one header and one footer.');
      needsRoom(site, 1);
      const out = duplicateSection(site, section.id);
      state.site = out.site;
      added.section = out.id;
      lines.push(`+ section ${out.id} (a copy of ${section.id}) on ${where(site, section.pageId)}`);
      return;
    }
    case 'remove_section': {
      const site = siteOf(state);
      const section = sectionOf(site, c.section, added);
      if (isChromeSlot(section.pageId))
        throw new SiteRefused(
          'not_allowed',
          'The header and footer stay on every page: replace one with add_section of a header or footer variant.',
        );
      state.site = deleteSection(site, section.id);
      lines.push(
        `- section ${section.id} ${section.variant ?? section.kind} on ${where(site, section.pageId)}`,
      );
      return;
    }
    case 'swap_section': {
      const site = siteOf(state);
      const section = sectionOf(site, c.section, added);
      if (c.variant !== undefined) {
        const v = variantOf(c.variant);
        if (v.kind !== section.kind)
          throw new SiteRefused(
            'variant_unknown',
            `${v.id} is a ${v.kind} layout; section ${section.id} is ${section.kind}: ${layoutIds(section)}.`,
          );
        if (!layoutsOf(section).includes(v))
          throw new SiteRefused(
            'not_allowed',
            `${v.id} can't show a sheet, whose rows have nothing to tick: ${layoutIds(section)}.`,
          );
      }
      // What the old layout lacked is left out, never another business's words or address.
      const next = swapSectionLayout(site, section.id, c.variant, NO_SAMPLE);
      if (next === site)
        throw new SiteRefused(
          'not_allowed',
          `Section ${section.id} has no other layout to swap to.`,
        );
      state.site = next;
      const now = next.sections.find((s) => s.id === section.id)!;
      lines.push(`~ section ${section.id} laid out as ${now.variant}, its words and pictures kept`);
      return;
    }
    case 'fill_section': {
      const site = siteOf(state);
      const section = sectionOf(site, c.section, added);
      const given = givenTo(site, section, c.content, added);
      const { content, without } = given;
      // A Concept Graphic's rows are set apart from its words, which stay as they are when none are given.
      const concept = conceptPatchOf(c.content);
      const words = Object.keys(content);
      const next = concept ? withConcept(site, section, concept) : site;
      const done =
        words.length || without.length || !concept
          ? filled(next, section, given)
          : { site: next, ids: '' };
      state.site = done.site;
      const said = [...words, ...(concept ? ['concept'] : [])].join(', ');
      const left = without.length ? `${said ? '; ' : ''}left out ${without.join(', ')}` : '';
      lines.push(
        `~ section ${section.id} ${section.variant}: ${said + left || 'nothing new'}${done.ids}${notDrawn(sectionVariant(section.variant), content)}`,
      );
      return;
    }
    case 'add_item': {
      const site = siteOf(state);
      const section = sectionOf(site, c.section, added);
      const group = groupOf(c.group) ?? 'items';
      const after =
        c.item !== undefined ? itemRefOf(site, section, c.item, group, added) : undefined;
      const count = groupItems(sectionRoot(site, section), group).length;
      if (!count)
        throw new SiteRefused(
          'not_allowed',
          `Section ${section.id} (${section.variant ?? section.kind}) has no ${group} to add to.`,
        );
      const limits = itemLimits(section, group);
      const noun = itemNoun(section.kind, group);
      const [one] = noun;
      if (count >= limits.max)
        throw new SiteRefused(
          'limit',
          `${section.variant ?? section.kind} shows ${counted(limits.max, noun)} at most; it has ${count}. Remove one first, or swap_section to a layout with more room.`,
        );
      const content =
        c.content === undefined || c.content === null
          ? undefined
          : group === 'fields'
            ? fieldContent(c.content)
            : itemOf(site, c.content, 'content', added);
      const out = addSectionItem(site, section.id, {
        group,
        at: after ? after.index + 1 : count,
        ...(content ? { content } : {}),
        ...NO_SAMPLE,
      });
      if (!out.id)
        throw new SiteRefused('limit', `Section ${section.id} has no room for another ${one}.`);
      state.site = out.site;
      added.item = out.id;
      const place = (after ? after.index + 1 : count) + 1;
      const left =
        content && group === 'items'
          ? notDrawn(sectionVariant(section.variant), { items: [content] })
          : '';
      lines.push(`+ item ${out.id} in ${section.id} (${one} ${place} of ${count + 1})${left}`);
      return;
    }
    case 'duplicate_item': {
      const site = siteOf(state);
      const section = sectionOf(site, c.section, added);
      const item = itemRefOf(site, section, c.item, groupOf(c.group), added);
      const limits = itemLimits(section, item.group);
      const noun = itemNoun(section.kind, item.group);
      const [one] = noun;
      if (item.count >= limits.max)
        throw new SiteRefused(
          'limit',
          `${section.variant ?? section.kind} shows ${counted(limits.max, noun)} at most; it has ${item.count}.`,
        );
      const out = duplicateSectionItem(site, section.id, item.id, {
        group: item.group,
        ...NO_SAMPLE,
      });
      if (!out.id)
        throw new SiteRefused('limit', `Section ${section.id} has no room for another ${one}.`);
      state.site = out.site;
      added.item = out.id;
      lines.push(
        `+ item ${out.id} in ${section.id} (a copy of ${item.id}, ${one} ${item.index + 2} of ${item.count + 1})`,
      );
      return;
    }
    case 'remove_item': {
      const site = siteOf(state);
      const section = sectionOf(site, c.section, added);
      const item = itemRefOf(site, section, c.item, groupOf(c.group), added);
      const limits = itemLimits(section, item.group);
      const noun = itemNoun(section.kind, item.group);
      if (item.count <= limits.min)
        throw new SiteRefused(
          'limit',
          `${section.variant ?? section.kind} keeps ${counted(limits.min, noun)} at least.`,
        );
      const node = groupItems(sectionRoot(site, section), item.group)[item.index]!;
      state.site = removeSectionItem(site, section.id, item.id, NO_SAMPLE);
      lines.push(`- item ${item.id} in ${section.id} (${itemWords(section, node, item.group)})`);
      return;
    }
    case 'move_item': {
      const site = siteOf(state);
      const section = sectionOf(site, c.section, added);
      const item = itemRefOf(site, section, c.item, groupOf(c.group), added);
      const to = placeOf(c.to, 'to', item.count);
      state.site = moveSectionItem(site, section.id, item.id, to - 1, NO_SAMPLE);
      lines.push(`~ item ${item.id} in ${section.id} to place ${to} of ${item.count}`);
      return;
    }
    case 'set_node': {
      const site = siteOf(state);
      const section = sectionOf(site, c.section, added);
      const node = nodeOf(site, section, c.node);
      const at = c.at ?? 'desktop';
      if (at !== 'desktop' && at !== 'tablet' && at !== 'phone')
        throw new SiteRefused('invalid_change', 'at is desktop, tablet or phone.');
      const patch = propsOf(site, c.props, added);
      const keys = Object.keys(patch);
      // An animation is the same at every size: Desktop's base, whatever `at` says (animation.md "The model").
      const motion = splitMotion(patch);
      state.site = setNodeProps(site, section.id, node.id, at, patch);
      if (motion) state.site = setNodeProps(state.site, section.id, node.id, 'desktop', motion);
      lines.push(
        `~ node ${node.id} in ${section.id}${at === 'desktop' ? '' : ` at ${at}`}: ${keys.join(', ')}${patch.link ? linkNotDrawn(section.kind, sectionRoot(site, section), node) : ''}`,
      );
      return;
    }
    case 'set_media': {
      const site = siteOf(state);
      const out = setMedia(site, sectionOf(site, c.section, added), c, state.found, added);
      state.site = out.site;
      lines.push(out.line);
      return;
    }
    case 'reset_node': {
      let site = siteOf(state);
      const section = sectionOf(site, c.section, added);
      const node = nodeOf(site, section, c.node);
      if (c.at !== 'tablet' && c.at !== 'phone')
        throw new SiteRefused(
          'invalid_change',
          'at is tablet or phone: Desktop is the base itself.',
        );
      if (!Array.isArray(c.keys) || !c.keys.length)
        throw new SiteRefused(
          'invalid_change',
          'keys is a list of the props to reset, e.g. ["textStyle"].',
        );
      for (const key of c.keys)
        site = resetNodeProp(site, section.id, node.id, c.at, key as keyof NodeProps);
      state.site = site;
      lines.push(
        `~ node ${node.id} in ${section.id} at ${c.at}: ${c.keys.join(', ')} back to Desktop's`,
      );
      return;
    }
    case 'theme': {
      const site = siteOf(state);
      const { theme, said } = themeAfter(site.theme, c);
      state.site = setTheme(site, theme);
      if (c.fixContrast) {
        const fixed = fixedContrast(state.site);
        state.site = fixed.site;
        said.push(fixed.said);
      }
      lines.push(`~ theme: ${said.join(', ')} (every page restyled)`);
      return;
    }
    case 'settings': {
      const { site, line } = settingsAfter(siteOf(state), c);
      state.site = site;
      lines.push(line);
      return;
    }
    case 'connect': {
      const site = siteOf(state);
      const section = sectionOf(site, c.section, added);
      const source = sourceOf(section, c.source);
      const postsUnder = typeof c.postsUnder === 'string' ? c.postsUnder : null;
      if (postsUnder && source.kind === 'articles') {
        const problem = postsRouteProblem(site, postsUnder);
        if (problem) throw new SiteRefused('route_invalid', `${postsUnder}: ${problem}`);
      }
      const next = connectSection(site, section.id, source, { postsUnder });
      state.site = next;
      const posts =
        next.pages.length > site.pages.length ? next.pages[next.pages.length - 1] : undefined;
      if (posts) added.page = posts.id;
      lines.push(
        `~ section ${section.id} connected to ${source.app} "${source.name}" (${source.itemId})${posts ? `; + page ${posts.id} ${posts.route} for its posts` : ''}`,
      );
      return;
    }
    case 'disconnect': {
      const site = siteOf(state);
      const section = sectionOf(site, c.section, added);
      if (!isConnected(section))
        throw new SiteRefused('not_allowed', `Section ${section.id} is not connected to anything.`);
      state.site = disconnectSection(site, section.id, null, state.links);
      const now = state.site.sections.find((s) => s.id === section.id)!;
      lines.push(`~ section ${section.id} disconnected: now ${now.variant}, holding its own words`);
      return;
    }
    default:
      throw new SiteRefused('invalid_change', `No change "${String((c as { op?: unknown }).op)}".`);
  }
}

/** The changes applied in order to the tab's site; the tab with its new site and a line a change, or the refusal. */
export function applySiteChanges(
  tab: Tab,
  changes: readonly SiteChange[],
  options: SiteChangeOptions,
): SiteChangesOutcome {
  const state: State = {
    site: tab.site,
    added: { page: null, section: null, item: null },
    lines: [],
    links: options.links,
  };
  for (let i = 0; i < changes.length; i++) {
    try {
      state.found = options.media?.get(i);
      applyOne(state, changes[i]!, tab);
    } catch (err) {
      if (err instanceof SiteRefused)
        return { refusal: { code: err.code, message: err.message, change: i } };
      throw err;
    }
  }
  return { tab: state.site ? { ...tab, site: state.site } : tab, lines: state.lines };
}
