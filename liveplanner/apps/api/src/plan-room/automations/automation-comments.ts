// A card's comments as a run reads them (docs/specs/026-plan/automations.md "Values" `{{card.comments}}`, "What each
// does" Summarise Card; blueprint automations.md "Steps build on each other; Send Email to an Email field"): the
// threads this plan holds on the card, read once. Summarise Card is sent every comment's text, oldest first;
// `{{card.comments}}` reads the threads as text with their authors (@liveplanner/items commentsText).
import { commentsText } from '@liveplanner/items';
import type { CardThread } from '@liveplanner/project';
import { linksOfItem, readThreads } from '../../db/card-threads';
import type { PlanEnv } from '../../types';

// The card's threads this plan holds (a thread another plan holds on it is that plan's).
async function threadsOf(env: PlanEnv, planId: string, cardId: string): Promise<CardThread[]> {
  const links = (await linksOfItem(env, planId, cardId)).filter((l) => l.home === planId);
  return readThreads(
    env,
    planId,
    links.map((l) => l.threadId),
  );
}

/** Every comment on the card's threads, text only, oldest first. */
export async function allComments(env: PlanEnv, planId: string, cardId: string): Promise<string[]> {
  return (await threadsOf(env, planId, cardId))
    .flatMap((t) => t.comments)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((c) => c.text);
}

/** `{{card.comments}}` for the card: its threads as text, for the run's values. */
export async function cardCommentsValue(
  env: PlanEnv,
  planId: string,
  cardId: string,
): Promise<{ card: string; text: string }> {
  return { card: cardId, text: commentsText(await threadsOf(env, planId, cardId)) };
}
