// The owner's email about a hold, a takedown or a restore (docs/specs/040-publishing/abuse.md "What its owner is
// emailed"; blueprint publish-api.md "Reports and moderation"). The registry keeps which are owed, so one that can't go
// now goes with a later daily run, once. About the person's account, so no notification switch is read. Never throws:
// what it is about is done already.

import { accountEmails } from '@liveworkspace/auth-client';
import { isAccountOwner } from '../accounts/client';
import { accountCredentials } from '../auth/accounts';
import { emailEnabled, sendEmail } from '../email/client';
import { moderationEmail } from '../email/moderation-email';
import { siteRoom } from '../site-client';
import type { Env } from '../types';
import { OWED_MAIL_A_DAY } from './constants';
import { addressUrlOf } from './publish-env';
import type { RegistryApi } from './publish-service';
import type { OwedMail } from './registry-moderation';

type Registry = Pick<RegistryApi, 'site' | 'owedMail' | 'claimMail' | 'settleMail'>;

/** Sends what is owed about a site, or about every site; answers how many went. */
export async function sendOwedMail(
  env: Env,
  registry: Registry,
  siteId: string | null = null,
): Promise<number> {
  // Nobody can be asked for an address, or nothing can carry it: owed until they can.
  if (!emailEnabled(env) || !accountCredentials(env)) return 0;
  let sent = 0;
  try {
    for (const mail of await registry.owedMail(OWED_MAIL_A_DAY, siteId)) {
      if (!(await registry.claimMail(mail.id))) continue;
      const end = await sendOne(env, registry, mail).catch((err: unknown) => {
        console.warn('[moderation] owner not told', { siteId: mail.siteId, reason: String(err) });
        return 'later' as const;
      });
      await registry.settleMail(mail.id, end !== 'later');
      if (end === 'sent') sent += 1;
    }
  } catch (err) {
    console.warn('[moderation] owed mail not sent', { reason: String(err) });
  }
  return sent;
}

async function sendOne(
  env: Env,
  registry: Registry,
  mail: OwedMail,
): Promise<'sent' | 'nobody' | 'later'> {
  const { siteId } = mail;
  // The owner now, as the site knows them: a site may have changed hands since it was last published.
  const { meta } = await siteRoom(env, siteId).outline();
  if (!meta || !isAccountOwner(meta.ownerId)) return 'nobody';
  // Throws when accounts can't say, which is not the same as having no address.
  const to = (await accountEmails(accountCredentials(env)!, [meta.ownerId]))[meta.ownerId];
  if (!to) return 'nobody';
  const reg = await registry.site(siteId);
  const email = moderationEmail(env, {
    ...mail,
    siteName: meta.name,
    address: reg?.primary ? addressUrlOf(env, reg.primary) : null,
  });
  const { sent } = await sendEmail(env, {
    ...email,
    to,
    // A reply reaches whoever looks at reports, where that inbox is set.
    ...(env.ABUSE_EMAIL ? { replyTo: env.ABUSE_EMAIL } : {}),
  });
  return sent ? 'sent' : 'later';
}
