// A form and its rule (docs/specs/040-publishing/enquiries.md "The form's rule", "Forms made before this"): the first
// time a form is met, its rule is made with the place it had, and a note says it has had one. Both in the caller's
// transaction, so no answer finds a form half moved, and never again once the note is there: what becomes of the rule
// after that is the person's own doing.
import type { ItemPart, ItemRule } from '@liveworkspace/automations/item';
import type { AutomationPerson } from '@liveworkspace/automations';
import type { AutomationStore } from '@liveworkspace/automations/room';
import { answerCardStep, formRule, hearsForm, ownerEmail } from '@livesites/design/automations';
import {
  contactPage,
  isContactForm,
  oldSendTos,
  readOldSendTo,
  type OldSendTo,
  type Site,
} from '@livesites/design/site';
import type { EnquiryStore } from './enquiry-store';

/** A form to meet. `old`: the setting it had; absent, it never had one and emails the owner. */
export type Seed = { section: string; page: string; old?: OldSendTo };

/** The forms of a site as stored, each with the setting its stored JSON still holds. */
export function seedsOf(site: Site, raw: unknown): Seed[] {
  const old = oldSendTos(raw);
  return site.sections
    .filter((s) => isContactForm(site, s))
    .map((s) => ({
      section: s.id,
      page: contactPage(site, s),
      ...(old.has(s.id) ? { old: old.get(s.id)! } : {}),
    }));
}

/** What the live site was published with decides, since that is where its visitors' answers went; a form it doesn't
 *  hold keeps what is saved. `live`: `_host/contact.json`'s forms. */
export function withLive(
  seeds: readonly Seed[],
  live: Readonly<Record<string, unknown>> | null,
): Seed[] {
  if (!live) return [...seeds];
  return seeds.map((seed) => {
    const form = Object.hasOwn(live, seed.section)
      ? (live[seed.section] as { sendTo?: unknown } | null)
      : null;
    return form && form.sendTo !== undefined ? { ...seed, old: readOldSendTo(form.sendTo) } : seed;
  });
}

const stepsOf = (old: OldSendTo | undefined): ItemPart[] =>
  old?.kind === 'plan' ? [answerCardStep(old)] : [ownerEmail()];

/** Whose the rule is: who chose the plan, else the site's owner. */
export const authorFor = (old: OldSendTo | undefined, owner: string): string =>
  old?.kind === 'plan' ? (old.chosenBy ?? owner) : owner;

/** Meets one form. Synchronous: call it in the transaction that needs it met. Answers whether it was new. */
export function meetForm(
  o: {
    store: EnquiryStore;
    rules: AutomationStore<ItemRule>;
    person: (id: string) => AutomationPerson;
    owner: string;
    now: number;
  },
  seed: Seed,
): boolean {
  const { store, rules, now } = o;
  if (store.met(seed.section)) return false;
  const all = rules.list();
  const moved = seed.old !== undefined;
  // Somebody made one for it already, in the builder: it is the form's, as it is.
  const held = all.find((r) => r.trigger['form'] === seed.section && hearsForm(r, seed.section));
  if (held) {
    store.meet({ section: seed.section, rule: held.id, moved: false }, now);
    return true;
  }
  const stamp = { by: o.person(authorFor(seed.old, o.owner)), at: now };
  const rule: ItemRule = {
    ...formRule(seed, stepsOf(seed.old), {
      rules: all,
      // The zone of the site's other rules: nothing of this one reads a clock.
      timeZone: all[0]?.timeZone ?? 'UTC',
    }),
    id: crypto.randomUUID(),
    enabled: true,
    made: stamp,
    edited: stamp,
  };
  // Past the item's own bound too: an answer with nowhere to go is worse than a rule too many.
  rules.insert(rule);
  store.meet({ section: seed.section, rule: rule.id, moved }, now);
  console.info('[enquiries] form met', { place: seed.old?.kind ?? 'new' });
  return true;
}
