// A rule's Send Email through this app's email (blueprint automations.md "The kit": mail;
// docs/specs/014-identity/transactional-email.md): the platform's mailer (@liveworkspace/automations/room kitMail)
// over livesites's shell, sender and addresses. A person of the site gets it only at their verified address
// and only while they have not turned assigned-action emails off (`notifyActionAssigned`, the switch for mail that
// tells someone about work on a site), as livediagram's rule emails read. Null without the EMAIL binding, so the
// step says "Email isn't set up here".
import { kitMail as itemKitMail, type ItemMailer } from '@liveworkspace/automations/room';
import { accountsAllowance } from '@liveworkspace/index-app';
import { accountCredentials } from '../../auth/accounts';
import { appBaseUrl, emailEnabled, sendEmail } from '../../email/client';
import { automationEmailLook } from '../../email/email-shell';
import { notifyRecipients } from '../../accounts/notify';
import type { SiteEnv } from '../../types';
import { readSiteMeta } from '../site-content';
import { siteItemUrl } from './kit-outline';

export function kitMail(env: SiteEnv, siteId: string): ItemMailer | null {
  if (!emailEnabled(env)) return null;
  return itemKitMail({
    look: automationEmailLook(env),
    baseUrl: appBaseUrl(env),
    itemId: siteId,
    itemName: async () => (await readSiteMeta(env, siteId))?.name ?? '',
    itemUrl: siteItemUrl(env, siteId),
    allowance: accountsAllowance(accountCredentials(env)),
    addressOf: async (personId) =>
      (await notifyRecipients(env, [personId], 'notifyActionAssigned')).get(personId),
    send: (email) => sendEmail(env, email),
  });
}
