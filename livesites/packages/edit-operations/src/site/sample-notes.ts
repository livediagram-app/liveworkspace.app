// Sample text and buttons with no link, in the words an agent reads (docs/specs/024-agents/site-for-agents.md "Sample
// text"): the sections one change_site left with some, for its checks, and the whole site's as publish_site's warnings.
// They warn, never refuse: real words can be the same as a sample's.
import {
  SITE_FOOTER,
  SITE_HEADER,
  conceptOf,
  sectionRoot,
  type Site,
  type SiteNode,
  type SiteSection,
} from '@livesites/design/site';
import {
  deadButtons,
  kindLabel,
  sampleParts,
  samplePartsText,
  type SamplePart,
} from '@livesites/templates/site';
import type { PublishProblem } from '@livesites/api-schema/publish';

/** Sections a call names in full, and places a publish warning names. */
const CHECKED_MAX = 6;
const NAMED_MAX = 3;

const routeOf = (site: Site, s: SiteSection) =>
  site.pages.find((p) => p.id === s.pageId)?.route ?? null;

const whereOf = (site: Site, s: SiteSection) =>
  s.pageId === SITE_HEADER
    ? 'the header'
    : s.pageId === SITE_FOOTER
      ? 'the footer'
      : (routeOf(site, s) ?? '?');

type Left = { section: SiteSection; parts: SamplePart[] };

/** A section as it draws: a component's use shows the component's rows. */
const drawnOf = (site: Site, s: SiteSection) => {
  const concept = conceptOf(site, s);
  return { kind: s.kind, variant: s.variant, ...(concept ? { concept } : {}) };
};

function leftIn(site: Site, sections: readonly SiteSection[]): Left[] {
  return sections.flatMap((section) => {
    const parts = sampleParts(drawnOf(site, section), sectionRoot(site, section));
    return parts.length ? [{ section, parts }] : [];
  });
}

/** The sections `site` has that `before` had not, or had otherwise: what one call added or changed. */
function changedSections(site: Site, before: Site | undefined): readonly SiteSection[] {
  if (!before) return site.sections;
  const was = new Map(before.sections.map((s) => [s.id, s]));
  return site.sections.filter((s) => {
    const old = was.get(s.id);
    return (
      !old ||
      old.variant !== s.variant ||
      old.concept !== s.concept ||
      sectionRoot(before, old) !== sectionRoot(site, s)
    );
  });
}

/** A line for each section the call added or changed that still holds sample words or pictures. */
export function sampleChecks(site: Site, before?: Site): string[] {
  const left = leftIn(site, changedSections(site, before));
  const lines = left
    .slice(0, CHECKED_MAX)
    .map(
      ({ section: s, parts }) =>
        `sample text: section ${s.id} ${s.variant ?? s.kind} on ${whereOf(site, s)}: ${samplePartsText(parts)}`,
    );
  if (lines.length)
    lines[0] +=
      '. Write your own with fill_section or set_node, or give a part as null to leave it out';
  const more = left.length - lines.length;
  if (more > 0)
    lines.push(
      `sample text: ${more} more section${more === 1 ? '' : 's'}; read_site marks each part`,
    );
  return lines;
}

const andMore = (named: readonly string[], more: number) =>
  `${named.join(', ')}${more > 0 ? ` and ${more} more` : ''}`;

/** What publishing should warn an agent of: sample text still there, and buttons that go nowhere. */
export function samplePublishWarnings(site: Site): PublishProblem[] {
  const out: PublishProblem[] = [];
  const left = leftIn(site, site.sections);
  const place = (s: SiteSection) =>
    `the ${kindLabel(s.kind)} section ${s.id}${routeOf(site, s) ? ` on ${routeOf(site, s)}` : ''}`;
  if (left.length)
    out.push({
      code: 'sample_text',
      route: null,
      message: `Sample text or pictures are still on the site, in ${left.length} section${left.length === 1 ? '' : 's'}: ${andMore(
        left
          .slice(0, NAMED_MAX)
          .map(({ section, parts }) => `${place(section)} (${samplePartsText(parts)})`),
        left.length - NAMED_MAX,
      )}. Change them, or give a part as null in fill_section to leave it out.`,
      blocking: false,
    });
  const dead = site.sections.flatMap((s) =>
    deadButtons(drawnOf(site, s), sectionRoot(site, s)).map((node: SiteNode) => ({ s, node })),
  );
  if (dead.length)
    out.push({
      code: 'button_no_link',
      route: null,
      message: `${dead.length} button${dead.length === 1 ? ' has' : 's have'} no link, so pressing ${dead.length === 1 ? 'it' : 'them'} does nothing: ${andMore(
        dead
          .slice(0, NAMED_MAX)
          .map(
            ({ s, node }) => `${JSON.stringify(node.props.text)} in ${place(s)} (node ${node.id})`,
          ),
        dead.length - NAMED_MAX,
      )}.`,
      blocking: false,
    });
  return out;
}
