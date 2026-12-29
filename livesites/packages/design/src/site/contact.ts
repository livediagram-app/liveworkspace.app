// A Contact section's form (docs/specs/030-site/section-library.md "Contact", "Where the answers go"; docs/specs/
// 040-publishing/hosting.md "Contact answers"): on the published site its fields post to the site's own address,
// `/_contact/<section id>`, and the host passes them to the api, which emails them to the site owner's verified
// account email or makes one card in a liveplanner plan. Which of the two is the section's `sendTo`, read here; the
// build's `_host/contact.json` (never served) names each form's fields and destination, so a post can choose
// nothing itself.
import type { ContactSendTo, Site, SiteNode, SiteSection } from './types';

// The tree a section draws: its component's when it shows one (render-html's sectionRoot, kept here so the parser can
// read this module without the renderer).
function sectionRoot(site: Pick<Site, 'components'>, section: SiteSection): SiteNode {
  const c = section.componentId ? site.components?.find((x) => x.id === section.componentId) : null;
  return c ? c.root : section.root;
}

const ID = /^[A-Za-z0-9_-]{1,100}$/;
const NAME_MAX = 200;
const STATUS_MAX = 100;

const str = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null;

/** A stored destination, or undefined for anything else (absent is the owner's email). */
export function parseSendTo(v: unknown): ContactSendTo | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const r = v as Record<string, unknown>;
  if (r.kind === 'email') return { kind: 'email' };
  if (r.kind !== 'plan') return undefined;
  const planId = typeof r.planId === 'string' && ID.test(r.planId) ? r.planId : null;
  const cardTypeId =
    typeof r.cardTypeId === 'string' && ID.test(r.cardTypeId) ? r.cardTypeId : null;
  const status = str(r.status, STATUS_MAX);
  if (!planId || !cardTypeId || !status) return undefined;
  const planName = str(r.planName, NAME_MAX);
  return { kind: 'plan', planId, cardTypeId, status, ...(planName ? { planName } : {}) };
}

/** A section's stored destination: a complete one, or Plan chosen with its plan, type or column still to pick (kept
 *  so the choice sticks; the build reads it with parseSendTo, which sends an incomplete one to email). */
export function parseStoredSendTo(v: unknown): ContactSendTo | undefined {
  const whole = parseSendTo(v);
  if (whole || !v || typeof v !== 'object') return whole;
  const r = v as Record<string, unknown>;
  if (r.kind !== 'plan') return undefined;
  const id = (x: unknown) => (typeof x === 'string' && ID.test(x) ? x : '');
  const planId = id(r.planId);
  const planName = planId ? str(r.planName, NAME_MAX) : null;
  return {
    kind: 'plan',
    planId,
    cardTypeId: planId ? id(r.cardTypeId) : '',
    status: planId ? (str(r.status, STATUS_MAX) ?? '') : '',
    ...(planName ? { planName } : {}),
  };
}

/** Where the section's answers go: its own choice, else the owner's account email. */
export const sendToOf = (section: Pick<SiteSection, 'sendTo'>): ContactSendTo =>
  section.sendTo ?? { kind: 'email' };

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

/** What the host and api need of one form (`_host/contact.json`): its fields and its destination. */
export type HostContact = { fields: ContactField[]; sendTo: ContactSendTo };

/** Every Contact form on the site's pages, by section id, for `_host/contact.json`; null when there are none. */
export function hostContacts(site: Site): Record<string, HostContact> | null {
  const out: Record<string, HostContact> = {};
  for (const s of site.sections) {
    if (!isContactForm(site, s)) continue;
    // A plan not fully chosen (no plan, type or column yet) sends to the owner's email until it is.
    const sendTo = parseSendTo(s.sendTo) ?? { kind: 'email' as const };
    out[s.id] = { fields: contactFields(sectionRoot(site, s)), sendTo };
  }
  return Object.keys(out).length ? out : null;
}

/** The address a Contact form posts to. */
export const contactAction = (sectionId: string) => `/_contact/${sectionId}`;
