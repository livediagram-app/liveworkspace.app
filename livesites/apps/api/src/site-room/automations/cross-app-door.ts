// A step from another app's rule on this site (docs/specs/013-workspace/automations.md "Steps in other apps", "As a
// target"; liveworkspace blueprint cross-app.md "The door"): Publish a Site, by the path this site's own Publish Site
// takes (publish/rule-publish.ts), as that rule's author. The internal door has checked the author's grant; the
// publish checks their right again and reads what the site shows as them. No writer's window: it writes nothing of
// the site's content, and its events carry the chain themselves.
import type { AutomationStepAnswer, AutomationStepDoorCall } from '@liveworkspace/index-client';
import {
  crossAppAuthor,
  takeCrossAppStep,
  type StepOutcome,
} from '@liveworkspace/automations/room';
import { getParticipant } from '../../accounts/profiles';
import { publishByRule, RuleSite } from '../../publish/rule-publish';
import { ensureSchema } from '../site-room-content';
import type { SiteRoom } from '../site-room';
import { kitMail } from './kit-mail';
import { ownerOfSite } from './site-publish-kit';

/** The index waits ten seconds for a door; a publish past this has started and is let finish. */
export const PUBLISH_ANSWER_MS = 8_000;

const answerOf = (out: StepOutcome, title: string): AutomationStepAnswer => {
  if (out.ok) return { ok: true, text: `Published “${title}”` };
  if (out.pause) return { ok: false, code: 'no_access', reason: '' };
  // Nothing new, or held back: said, and nothing went wrong.
  return out.skip
    ? { ok: true, text: `Left “${title}” as it is: ${out.text}` }
    : { ok: false, code: 'failed', reason: `“${title}”: ${out.text}` };
};

export async function itemAutomationStep(
  room: SiteRoom,
  siteId: string,
  call: AutomationStepDoorCall,
): Promise<AutomationStepAnswer> {
  room.bindSite(siteId);
  if (!room.storedSchema()) return { ok: false, code: 'no_access', reason: '' };
  ensureSchema(room);
  const env = room.requireEnv();
  return takeCrossAppStep({}, call, {
    site_publish: async (step) => {
      const author = await crossAppAuthor(call.author, (id) => getParticipant(env, id));
      const title = step.target.title || 'Untitled';
      const work = publishByRule({
        site: new RuleSite(env, siteId, call.author),
        author,
        rule: {
          key: `${call.rule.app}:${call.rule.item}:${call.rule.id}`,
          name: call.rule.name,
          chain: 1,
          cross: call.chain,
        },
        mail: kitMail(env, siteId),
        owner: () => ownerOfSite(env, siteId),
      });
      room.state.waitUntil(work);
      let timer: ReturnType<typeof setTimeout> | undefined;
      const slow = new Promise<null>((done) => {
        timer = setTimeout(() => done(null), PUBLISH_ANSWER_MS);
      });
      const out = await Promise.race([work, slow]);
      clearTimeout(timer);
      return out
        ? answerOf(out, title)
        : { ok: true, text: `Started publishing “${title}”; its Publish panel says how it ends` };
    },
  });
}
