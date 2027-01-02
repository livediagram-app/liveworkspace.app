// The email that says enquiries are waiting (docs/specs/040-publishing/enquiries.md "Telling the owner"): how many and
// why, and a way to them; never a word of what a visitor wrote, nor who they are. Free, and no rule's.
import type { EnquiryReason } from '@livesites/api-schema/enquiries';
import { ENQUIRIES_MAX, ENQUIRY_UNSENT_KEPT_DAYS } from '@livesites/api-schema/enquiries';
import { CONTACT_ANSWERED } from '@livesites/design/automations';
import { emailOf } from '../accounts/people';
import { sendEmail } from '../email/client';
import { enquiriesWaitingEmail } from '../email/templates';
import { RuleSite } from '../publish/rule-publish';
import { siteItemUrl } from '../site-room/automations/kit-outline';
import { ownerOfSite } from '../site-room/automations/site-owner';
import { readSiteMeta } from '../site-room/site-content';
import type { SiteRoom } from '../site-room/site-room';

const WHY: Readonly<Record<EnquiryReason, string>> = {
  no_rule: 'The form’s answers aren’t sent to anyone.',
  off: 'The form’s rule is off.',
  paused: 'The form’s rule is paused after failing again and again.',
  access: 'The form’s rule is paused: whoever made it can’t edit the site now.',
  month: 'This month’s automation runs are used.',
  limit: 'Today’s limit was reached. Those go by themselves tomorrow.',
  no_match: 'No rule sends these answers anywhere.',
  failed: 'They couldn’t be sent everywhere they should go.',
  unsure: 'Some may have been sent, but nobody can say.',
  waiting: 'A rule is holding them for later.',
};

/** Who hears of it: the site's owner while they are one of its people, else whoever last saved a form's rule and can
 *  still edit the site. */
async function toldPerson(room: SiteRoom): Promise<string | null> {
  const env = room.requireEnv();
  const siteId = room.siteId!;
  const owner = await ownerOfSite(env, siteId);
  if (owner) return owner;
  for (const rule of room.automations.store.list()) {
    if (rule.trigger.kind !== CONTACT_ANSWERED) continue;
    const { id } = rule.edited.by;
    if ((await new RuleSite(env, siteId, id).mayPublish()) === 'yes') return id;
  }
  return null;
}

/** Whether it was sent. Never throws. */
export async function tellOwner(
  room: SiteRoom,
  say: { count: number; reasons: readonly EnquiryReason[]; full: boolean },
): Promise<boolean> {
  const env = room.requireEnv();
  const siteId = room.siteId!;
  try {
    const person = await toldPerson(room);
    const to = person ? await emailOf(env, person) : null;
    if (!to) return false;
    const name = (await readSiteMeta(env, siteId))?.name ?? '';
    const { sent } = await sendEmail(env, {
      to,
      ...enquiriesWaitingEmail(env, {
        count: say.count,
        siteName: name,
        url: `${siteItemUrl(env, siteId)}?enquiries=unsent`,
        why: say.reasons.map((r) => WHY[r]),
        days: ENQUIRY_UNSENT_KEPT_DAYS,
        full: say.full ? ENQUIRIES_MAX : null,
      }),
    });
    return sent;
  } catch (error) {
    console.warn('[enquiries] owner not told', { siteId, error: String(error) });
    return false;
  }
}
