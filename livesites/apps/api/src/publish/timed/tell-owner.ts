// The owner's email about a timed change (docs/specs/040-publishing/timed-changes.md "Dates"). Never throws: one that
// can't be sent holds nothing up.
import type { ItemMailer } from '@liveworkspace/automations/room';
import { kitMail } from '../../site-room/automations/kit-mail';
import { ownerOfSite } from '../../site-room/automations/site-owner';
import type { SiteRoom } from '../../site-room/site-room';

export async function mailOwner(
  room: SiteRoom,
  rule: string,
  say: { subject: string; body: string },
): Promise<void> {
  const env = room.requireEnv();
  try {
    const mail: ItemMailer | null = kitMail(env, room.siteId!);
    const owner = mail && (await ownerOfSite(env, room.siteId!));
    if (owner) await mail.sendToPerson(owner, { ...say, rule });
  } catch (err) {
    console.warn('[timed] owner not told', { siteId: room.siteId, reason: String(err) });
  }
}
