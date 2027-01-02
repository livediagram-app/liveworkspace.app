// A Contact section's form (docs/specs/030-site/section-library.md "Contact", "Where the answers go"; docs/specs/
// 040-publishing/hosting.md "Contact answers"): on the published site its fields post to the site's own address,
// `/_contact/<section id>`, and the host passes them to the api, which keeps them in the site
// (docs/specs/040-publishing/enquiries.md). Where they go from there is the form's rule. The build's
// `_host/contact.json` (never served) names each form's fields, so a post can choose nothing itself.
import { sectionRoot } from './tree';
import { isChromeSlot, type Site, type SiteNode, type SiteSection } from './types';

const ID = /^[A-Za-z0-9_-]{1,100}$/;
/** An account id, as the api stamps it. */
const PERSON = /^[A-Za-z0-9_.:@-]{1,200}$/;
const NAME_MAX = 200;
const STATUS_MAX = 100;

const str = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null;

/** Where a form sent its answers when its place was a setting on its section (docs/specs/040-publishing/enquiries.md
 *  "Forms made before this"): the site owner's account email, or one card in a liveplanner plan. */
export type OldSendTo =
  | { kind: 'email' }
  | {
      kind: 'plan';
      planId: string;
      planName?: string;
      cardTypeId: string;
      status: string;
      /** Who chose the plan, as the api stamped it on each save; absent is the site's owner. */
      chosenBy?: string;
    };

/** The old setting, read only to make a form's rule the first time the form is met. A plan never fully chosen sent to
 *  the owner's email, as one that is absent did. */
export function readOldSendTo(v: unknown): OldSendTo {
  const email: OldSendTo = { kind: 'email' };
  if (!v || typeof v !== 'object') return email;
  const r = v as Record<string, unknown>;
  if (r.kind !== 'plan') return email;
  const id = (x: unknown) => (typeof x === 'string' && ID.test(x) ? x : null);
  const planId = id(r.planId);
  const cardTypeId = id(r.cardTypeId);
  const status = str(r.status, STATUS_MAX);
  if (!planId || !cardTypeId || !status) return email;
  const planName = str(r.planName, NAME_MAX);
  const chosenBy = typeof r.chosenBy === 'string' && PERSON.test(r.chosenBy) ? r.chosenBy : null;
  return {
    kind: 'plan',
    planId,
    cardTypeId,
    status,
    ...(planName ? { planName } : {}),
    ...(chosenBy ? { chosenBy } : {}),
  };
}

type StoredSection = { id?: unknown; sendTo?: unknown };

/** The old setting of each section of a stored site that still holds one, by section id. */
export function oldSendTos(site: unknown): Map<string, OldSendTo> {
  const sections = (site as { sections?: unknown } | null | undefined)?.sections;
  const out = new Map<string, OldSendTo>();
  for (const s of Array.isArray(sections) ? (sections as (StoredSection | null)[]) : [])
    if (typeof s?.id === 'string' && s.sendTo !== undefined) out.set(s.id, readOldSendTo(s.sendTo));
  return out;
}

/** A site about to be stored, without the old setting: `site` itself when it holds none. */
export function withoutOldSendTo<T>(site: T): T {
  const sections = (site as { sections?: readonly StoredSection[] } | null | undefined)?.sections;
  if (!Array.isArray(sections) || !sections.some((s) => s && 'sendTo' in s)) return site;
  return {
    ...site,
    sections: sections.map((s: StoredSection) => {
      if (!s || !('sendTo' in s)) return s;
      const { sendTo: _sendTo, ...rest } = s;
      return rest;
    }),
  };
}

export type ContactField = {
  id: string;
  label: string;
  kind: 'text' | 'email' | 'textarea' | 'select';
};

/** A form's fields in the order the page shows them (the nodes of type `field`). */
export function contactFields(root: SiteNode): ContactField[] {
  const out: ContactField[] = [];
  const walk = (n: SiteNode) => {
    if (n.type === 'field')
      out.push({
        id: n.id,
        label: (n.props.text ?? '').trim() || 'Field',
        kind: n.props.fieldKind ?? 'text',
      });
    for (const c of n.children ?? []) walk(c);
  };
  walk(root);
  return out;
}

/** Whether a section is a Contact form the published site posts: a Contact section with at least one field. */
export function isContactForm(site: Pick<Site, 'components'>, section: SiteSection): boolean {
  return section.kind === 'contact' && contactFields(sectionRoot(site, section)).length > 0;
}

/** What the host and api need of one form (`_host/contact.json`): its fields, and the page it is on. */
export type HostContact = { fields: ContactField[]; page?: string };

/** Every Contact form on the site's pages, by section id, for `_host/contact.json`; null when there are none. */
export function hostContacts(site: Site): Record<string, HostContact> | null {
  const out: Record<string, HostContact> = {};
  for (const s of site.sections)
    if (isContactForm(site, s))
      out[s.id] = { fields: contactFields(sectionRoot(site, s)), page: contactPage(site, s) };
  return Object.keys(out).length ? out : null;
}

/** The page a form is on, as people name it: its title, or "Every Page" for one in the header or the footer. */
export function contactPage(
  site: Pick<Site, 'pages'>,
  section: Pick<SiteSection, 'pageId'>,
): string {
  if (isChromeSlot(section.pageId)) return 'Every Page';
  const page = site.pages.find((p) => p.id === section.pageId);
  return page?.title.trim() || page?.route || 'a Page';
}

/** The address a Contact form posts to. */
export const contactAction = (sectionId: string) => `/_contact/${sectionId}`;
