// Ideas suggested on a public roadmap's page, inside the plan's room (docs/specs/026-plan/public-roadmap.md "Suggest
// an Idea on the page", "Your Ideas", "Ideas: limits and trust"; blueprint public-roadmap.md "Behaviour and state").
// Reached only through roadmap-public.ts, which has found the roadmap and checked it still answers.
//
//   POST /api/roadmaps/:planId/:code/ideas   { title, details, browser, website }: an idea made into a card
//   GET  /api/roadmaps/:planId/:code/ideas   ?browser=: Your Ideas, where each is now
import {
  ROADMAP_BROWSER_PATTERN,
  ROADMAP_IDEA_DETAILS_MAX,
  ROADMAP_IDEA_TITLE_MAX,
  ROADMAP_IDEA_TITLE_MIN,
  ROADMAP_MY_IDEAS_MAX,
  onRoadmap,
  roadmapColumnColor,
  sha256Hex,
  type RoadmapIdeaResponse,
  type RoadmapMyIdea,
  type RoadmapMyIdeasResponse,
} from '@liveplanner/api-schema';
import {
  boardShowsType,
  isArchived,
  isTrashed,
  itemStatus,
  itemTitle,
  itemVoteTotal,
  readItemCreate,
  type Item,
  type ItemPerson,
} from '@liveplanner/items';
import { readItems } from '../db';
import { readItem } from '../db/items';
import { appendItemHistory } from '../db/item-history';
import { createMany } from '../routes/item-routes';
import { relay } from '../routes/item-route-kit';
import type { PlanRouteContext } from '../routes/context';
import { reportServerEvent } from '../server-telemetry';
import { publicAnswer, publicRefusal, roadmapMissed } from './roadmap-answer';
import { planTypesOf, roadmapBoardNow } from './roadmap-boards';
import { publicVoterId } from './roadmap-code';
import { recordRoadmapIdea, roadmapIdeasOf, roadmapIdeasThisHour } from './roadmap-ideas-store';
import type { RoadmapRow } from './roadmap-store';
import { themePalette } from '@liveplanner/project';
import { cutText } from '@liveworkspace/model-core/text-cut';

// How many ideas one browser key sends a roadmap an hour, and one roadmap takes from everyone (spec "Ideas: limits
// and trust"). Safe ranges 1..20 and 10..500.
export const ROADMAP_IDEAS_PER_BROWSER_HOUR = 5;
export const ROADMAP_IDEAS_PER_HOUR = 50;

// The colour a roadmap's maker is drawn in on the board.
const ROADMAP_PERSON_COLOR = '#7c3aed';

/** The person an idea's card names as its maker: the roadmap itself, never a visitor. Its title, with "roadmap"
 *  after it unless the title already ends so ("Product Roadmap", not "Product Roadmap roadmap"). */
export function roadmapPerson(roadmap: Pick<RoadmapRow, 'code' | 'settings'>): ItemPerson {
  const title = roadmap.settings.title.trim();
  return {
    id: `roadmap:${roadmap.code.slice(4, 12)}`,
    name: cutText(/\broadmap$/i.test(title) ? title : `${title} roadmap`, 80),
    color: ROADMAP_PERSON_COLOR,
  };
}

// Control characters other than a line break (and a tab, kept as a space) dropped.
// oxlint-disable-next-line no-control-regex -- dropping control characters is the point
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f]/g;

/** A visitor's text as the card keeps it: plain, its controls dropped, trimmed; one line for a title. */
export function ideaText(raw: string, { oneLine }: { oneLine: boolean }): string {
  const plain = raw.replace(/\t/g, ' ').replace(/\r\n?/g, '\n').replace(CONTROL, '');
  return (oneLine ? plain.replace(/\s+/g, ' ') : plain.replace(/\n{3,}/g, '\n\n')).trim();
}

type IdeaBody = { title: string; details: string; browser: string; website: unknown };

// The body, or null for anything malformed (a title out of bounds included).
async function ideaBodyOf(request: Request): Promise<IdeaBody | null> {
  const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!raw || typeof raw !== 'object') return null;
  const { title, details = '', browser, website } = raw;
  if (typeof title !== 'string' || typeof details !== 'string') return null;
  if (typeof browser !== 'string' || !ROADMAP_BROWSER_PATTERN.test(browser)) return null;
  const t = ideaText(title, { oneLine: true });
  const d = ideaText(details, { oneLine: false });
  if (t.length < ROADMAP_IDEA_TITLE_MIN || t.length > ROADMAP_IDEA_TITLE_MAX) return null;
  if (d.length > ROADMAP_IDEA_DETAILS_MAX) return null;
  return { title: t, details: d, browser, website };
}

// The card id an idea makes (spec "Suggest an Idea on the page"): the same for the same words from the same browser, so
// an idea sent again because its answer was lost is one card. Hashed with the roadmap's code and the voter, so what a
// visitor sends never picks a card.
async function ideaCardId(code: string, voter: string, body: IdeaBody): Promise<string> {
  const text = JSON.stringify([code, voter, body.title, body.details]);
  return `ri${(await sha256Hex(new TextEncoder().encode(text))).slice(0, 30)}`;
}

const ideaLog = (result: string) => console.info('[roadmap] idea', { result });

/** POST: an idea made into a card in the roadmap's Ideas column, carrying this browser's vote. */
export async function sendIdea(
  ctx: PlanRouteContext,
  planId: string,
  roadmap: RoadmapRow,
): Promise<Response> {
  const ideas = roadmap.settings.ideas;
  if (!ideas) return roadmapMissed('ideas_off');
  const body = await ideaBodyOf(ctx.request);
  if (!body) {
    ideaLog('invalid');
    return publicRefusal('roadmap_idea_invalid', 400);
  }
  // The hidden field: a person never fills it, so a bot learns nothing from the answer it gets.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    ideaLog('dropped');
    const dropped: RoadmapIdeaResponse = { id: '', title: body.title, shown: false };
    return publicAnswer(dropped, 201);
  }
  const board = await roadmapBoardNow(ctx.env, planId, roadmap);
  if (!board) return roadmapMissed('no_board');
  // The column must still be the board's, and the idea's type one it shows.
  if (!board.setup.columns.some((c) => c.status === ideas.status))
    return roadmapMissed('ideas_off');
  const types = await planTypesOf(ctx.env, planId);
  const type = roadmap.settings.types.find((t) => boardShowsType(board.setup, t, types));
  if (!type) return roadmapMissed('ideas_off');

  const now = Date.now();
  const voter = await publicVoterId(planId, body.browser);
  const answered = (item: Item) => {
    const answer: RoadmapIdeaResponse = {
      id: item.id,
      title: itemTitle(item),
      shown: onRoadmap(roadmap.settings, board.setup, item, types),
    };
    return publicAnswer(answer, 201);
  };
  const id = await ideaCardId(roadmap.code, voter, body);
  // Sent before, its answer lost: the card is there already, whatever the hour holds.
  const again = async () => {
    const made = await readItem(ctx.env, planId, id);
    if (!made) return null;
    await recordRoadmapIdea(ctx.env, roadmap.code, id, voter, now);
    ideaLog('again');
    return answered(made);
  };
  const there = await again();
  if (there) return there;
  const hour = await roadmapIdeasThisHour(ctx.env, roadmap.code, voter, now);
  if (hour.mine >= ROADMAP_IDEAS_PER_BROWSER_HOUR) {
    ideaLog('limit');
    return publicRefusal('roadmap_idea_limit', 429);
  }
  if (hour.all >= ROADMAP_IDEAS_PER_HOUR) {
    ideaLog('busy');
    return publicRefusal('roadmap_ideas_busy', 429);
  }

  const create = readItemCreate({
    id,
    type,
    fields: { title: body.title, ...(body.details ? { description: body.details } : {}) },
    place: { status: ideas.status },
    votes: { [voter]: 1 },
  });
  if (typeof create === 'string') {
    console.error('[roadmap] idea.unmade', { rejection: create });
    return publicRefusal('roadmap_idea_invalid', 400);
  }
  const by = roadmapPerson(roadmap);
  const made = await createMany(ctx, { projectId: planId, owner: by.id }, [create], { by });
  if (made instanceof Response) {
    // The same idea, taken by a try that raced this one.
    const raced = made.status === 409 ? await again() : null;
    if (raced) return raced;
    // A full plan, or a write that kept racing: the roadmap is not taking ideas right now.
    ideaLog(made.status === 413 ? 'full' : 'busy');
    return roadmapMissed('ideas_off');
  }
  const item = made.items[0]!;
  await recordRoadmapIdea(ctx.env, roadmap.code, item.id, voter, now);
  relay(ctx, planId, made.items, [], made.rev);
  // The card's history starts with the idea, made by the roadmap.
  await appendItemHistory(ctx.env, planId, [{ before: null, after: item }], undefined, {
    role: 'system',
  });
  const { env } = ctx;
  ctx.waitUntil?.(reportServerEvent(env, 'Plan', 'Sent', 'Idea'));
  ideaLog('made');
  return answered(item);
}

/** GET: this browser's ideas on the roadmap, newest first, and where each is now. */
export async function myIdeas(
  ctx: PlanRouteContext,
  planId: string,
  roadmap: RoadmapRow,
): Promise<Response> {
  const browser = ctx.url.searchParams.get('browser');
  const none: RoadmapMyIdeasResponse = { ideas: [] };
  if (!browser || !ROADMAP_BROWSER_PATTERN.test(browser)) return publicAnswer(none);
  const voter = await publicVoterId(planId, browser);
  const ids = await roadmapIdeasOf(ctx.env, roadmap.code, voter, ROADMAP_MY_IDEAS_MAX);
  if (ids.length === 0) return publicAnswer(none);
  const board = await roadmapBoardNow(ctx.env, planId, roadmap);
  if (!board) return roadmapMissed('no_board');
  const [types, items] = await Promise.all([
    planTypesOf(ctx.env, planId),
    readItems(ctx.env, planId, ids),
  ]);
  const byId = new Map(items.map((i) => [i.id, i]));
  const ideas: RoadmapMyIdea[] = [];
  for (const id of ids) {
    const item = byId.get(id);
    // One the team deleted is left out.
    if (!item || isTrashed(item)) continue;
    const title = itemTitle(item) || 'Untitled';
    if (isArchived(item)) {
      ideas.push({ id, title, state: 'closed' });
      continue;
    }
    if (!onRoadmap(roadmap.settings, board.setup, item, types)) {
      ideas.push({ id, title, state: 'review' });
      continue;
    }
    const column = board.setup.columns.find((c) => c.status === itemStatus(item));
    ideas.push({
      id,
      title,
      state: 'shown',
      column: column?.name ?? '',
      color: roadmapColumnColor(board.setup, column?.status, themePalette(board.tab)),
      ...(roadmap.settings.voting ? { votes: itemVoteTotal(item) } : {}),
    });
  }
  const answer: RoadmapMyIdeasResponse = { ideas };
  return publicAnswer(answer);
}
