// What a rule in a person's file runs with (livepeople/docs/specs/013-workspace/automations.md): the platform's engine and
// steps, and the one step of our own, the summary email.
import { summaryEmail, summaryFacts } from '@livepeople/people';
import { KINDS, SUMMARY_STEP } from '@livepeople/people/automations';
import { itemTabUrl, roomItemOutline } from '@liveworkspace/api-kit/room/automations/kit-outline';
import {
  claimAddresses,
  kitMail,
  roomKitShared,
  sendToAddresses,
  withinOwnersDay,
  type ItemActionRunner,
  type ItemMailer,
  type ItemRoomKit,
  type StepOutcome,
} from '@liveworkspace/automations/room';
import { xmlEscape } from '@liveworkspace/icons';
import { accountsAllowance } from '@liveworkspace/index-app';
import { accountCredentials, profileOf, recipientsOf, teamPeople } from '../accounts';
import { appBaseUrl, automationEmailLook, emailEnabled, personUrl, sendEmail } from '../email';
import { indexService } from '../index-service';
import { reportServerEvents } from '../telemetry';
import type { RoomEnv } from '../types';
import type { PersonRoom } from './room';
import { ruleSnapshots } from './snapshots';
import type { PersonStore } from './store';

const failed = (text: string): StepOutcome => ({ ok: false, text });

function mailerOf(env: RoomEnv, store: PersonStore, itemId: string): ItemMailer | null {
  if (!emailEnabled(env)) return null;
  return kitMail({
    look: automationEmailLook(env),
    baseUrl: appBaseUrl(env),
    itemId,
    itemName: async () => store.head()!.name,
    itemUrl: personUrl(env, itemId),
    allowance: accountsAllowance(accountCredentials(env)),
    addressOf: async (id) => (await recipientsOf(env, [id], 'notifyActionAssigned')).get(id),
    send: (email) => sendEmail(env, email),
  });
}

/** The summary, to the one address in the file and nobody else, holding what the preview showed and a way to stop it. */
const emailTheSummary =
  (
    room: PersonRoom,
    env: RoomEnv,
    store: PersonStore,
    mailer: ItemMailer | null,
  ): ItemActionRunner =>
  async (_step, { event, outline, now }) => {
    if (!mailer) return failed('Email isn’t set up here');
    if (event.role === 'agent')
      return failed('An assistant finished this catchup, and only a person sends a summary');
    const record = store.record(String(event.data?.record ?? ''))?.record;
    if (record?.kind !== 'catchup' || record.draft) return failed('The catchup is gone');
    const { email: to } = store.head()!.details;
    if (!to) return failed('This person has no email address');
    const { name } = await profileOf(env, outline.ownerId);
    const email = summaryEmail(summaryFacts(record), name);
    if (!email) return failed('Nothing to send: no actions, and no part marked to share');
    const claim = claimAddresses(room.state.storage.sql, [to], now);
    if (claim.unsubscribed.length) return failed('They asked not to get these emails');
    const day = await withinOwnersDay(mailer.allowance, outline.ownerId, claim.send, now);
    if (claim.capped + day.held) return failed('Today’s limit on emails has been reached');
    const { sent } = await sendToAddresses(
      {
        optOutDoor: mailer.optOutDoor,
        optOutPage: mailer.optOutPage,
        compose: ({ unsubscribeUrl, unsubscribePage }) => ({
          kind: 'CatchupSummary' as const,
          subject: email.subject,
          html: `${email.html}<p><a href="${xmlEscape(unsubscribePage)}">Stop these emails</a></p>`,
          text: `${email.text}\n\nStop these emails: ${unsubscribePage}`,
          unsubscribeUrl,
          oneClick: true,
        }),
        send: (address, mail) => sendEmail(env, { ...mail, to: address }),
      },
      day.send,
    );
    return sent.length
      ? { ok: true, text: 'Emailed them a summary' }
      : failed('The email could not be sent');
  };

export function rulesKit(room: PersonRoom): ItemRoomKit | null {
  const { roomEnv: env, store, personId: itemId } = room;
  if (!env || !itemId || !room.started()) return null;
  const url = personUrl(env, itemId);
  const mail = mailerOf(env, store, itemId);
  return {
    kinds: KINDS,
    itemId,
    itemWord: KINDS.itemWord,
    category: 'Person',
    outline: () => {
      const head = store.head()!;
      return roomItemOutline({ meta: head, tabs: [], savedAt: head.savedAt }, url, {
        team: (teamId) => teamPeople(env, teamId),
        ownerName: async (id) => (await profileOf(env, id)).name,
      });
    },
    tabUrl: (id) => itemTabUrl(url, id),
    snapshots: ruleSnapshots(env, store, itemId, room.tier.scope()),
    // Asked for by the AI step alone, which a person has not got: what is in a file is never handed on.
    text: async () => '',
    mail,
    run: { [SUMMARY_STEP]: emailTheSummary(room, env, store, mail) },
    ...roomKitShared(room, {
      itemId,
      app: 'livepeople',
      baseUrl: appBaseUrl(env),
      index: indexService.appClient(env),
      env: {},
      telemetry: (events) => reportServerEvents(env, events),
    }),
  };
}
