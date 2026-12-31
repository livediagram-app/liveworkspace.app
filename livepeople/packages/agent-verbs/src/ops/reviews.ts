// Performance reviews (livepeople/docs/specs/006-person/reviews.md).
import { z } from 'zod';
import type { ReviewDTO } from '@livepeople/api-schema';
import { recordsIn, REVIEW_STATUSES, type ReviewContent } from '@livepeople/people';
import { defineOp, pick } from '../op';
import { personPath, readPerson } from '../product';
import { reviewLines, reviewView, type ReviewView } from '../view';
import { day, done, personId, row, version, words } from './fields';

const text = (what: string) => z.string().optional().describe(what);
const content = {
  title: text('A name for it, such as "Second Half"'),
  rating: z
    .number()
    .int()
    .nullable()
    .optional()
    .describe(
      'A step on the person’s scale, 1 the lowest. Give one only when the user has decided it',
    ),
  strengths: text('Strengths'),
  improve: text('Areas to improve'),
  goals: text('Goals for the next period'),
  summary: text('The written summary'),
};
const reviewId = z.string().describe('The review’s id');
const saved = {
  personId: words('Whose file it is in.'),
  review: row('The review as it is now, with its id and version.'),
};
const reviewText = ({ review }: Record<string, unknown>) => reviewLines(review as ReviewView);

/** What was given, without what was left out. */
const given = (fields: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));

export const addReview = defineOp({
  tool: 'add_review',
  verb: 'review.add',
  title: 'Start a review',
  description:
    'Start a performance review over a period, as a draft. The answer says how many records fall in it: read them with read_person, from and to. The Free plan keeps two reviews a person.',
  behaviour: 'write',
  input: { personId, start: day('The period’s first day'), end: day('Its last day'), ...content },
  output: {
    ...saved,
    recordsInPeriod: z.number().describe('How many records fall in the period.'),
  },
  run: async (ctx, { personId: id, ...fields }) => {
    const { details, records } = await readPerson(ctx.api, id);
    const made = await ctx.api.json<ReviewDTO>(personPath(id, 'reviews'), {
      method: 'POST',
      body: JSON.stringify({ id: ctx.newId(), content: { pinned: [], ...given(fields) } }),
    });
    const dated = records.map(({ record }) => ({ date: record.date }));
    return {
      personId: id,
      review: reviewView(made, details),
      recordsInPeriod: recordsIn(dated, fields).length,
    };
  },
  cli: {
    positionals: ['person'],
    examples: [
      'livepeople review add "Priya Nair" --start 2026-07-01 --end 2026-12-31',
      'livepeople review add "Priya Nair" --start 2026-10-01 --end 2026-12-31 --title Q4',
    ],
    prints: 'the review, with its id and version',
    text: reviewText,
  },
});

export const changeReview = defineOp({
  tool: 'change_review',
  verb: 'review.set',
  title: 'Change a review',
  description:
    'Change what you name in a review and leave the rest. status completed needs a rating and keeps the scale as it is that day; a completed review is only changed by setting its status back first. Complete one only when the user says to.',
  behaviour: 'destructive',
  input: {
    personId,
    reviewId,
    version,
    start: day('The period’s first day').optional(),
    end: day('Its last day').optional(),
    ...content,
    status: z.enum(REVIEW_STATUSES).optional().describe('Where it has got to'),
    pin: z.array(z.string()).optional().describe('Ids of records to pick as evidence'),
    unpin: z.array(z.string()).optional().describe('Ids of records to stop picking'),
  },
  output: saved,
  run: async (
    ctx,
    { personId: id, reviewId: ref, version: read, status, pin = [], unpin = [], ...fields },
  ) => {
    const { details, records, reviews } = await readPerson(ctx.api, id);
    const held = pick(reviews, ref, 'review');
    const dropped = new Set(unpin.map((rid) => pick(records, rid, 'record').id));
    const added = pin.map((rid) => pick(records, rid, 'record').id);
    const next: ReviewContent = {
      ...held.content,
      ...given(fields),
      pinned: [...new Set([...held.content.pinned, ...added])].filter((rid) => !dropped.has(rid)),
    };
    const now = await ctx.api.json<ReviewDTO>(personPath(id, 'reviews', held.id), {
      method: 'PUT',
      body: JSON.stringify({ version: read, content: next, ...(status ? { status } : {}) }),
    });
    return { personId: id, review: reviewView(now, details) };
  },
  cli: {
    positionals: ['person', 'reviewId'],
    examples: [
      'livepeople review set "Priya Nair" 1e7d --version-read 2 --strengths "Calm under pressure"',
      'livepeople review set "Priya Nair" 1e7d --version-read 3 --rating 4 --status completed',
    ],
    prints: 'the review, with its new version',
    text: reviewText,
    instead: {
      drop: ['version'],
      flags: {
        versionRead: z.coerce.number().int().describe('The version person view printed, as v3'),
      },
      read: ({ versionRead }) => ({ version: versionRead }),
    },
  },
});

export const deleteReview = defineOp({
  tool: 'delete_review',
  verb: 'review.rm',
  title: 'Delete a review',
  description:
    'Delete a review for good. The records it drew on stay. Only going back to a snapshot brings it back. Confirm with the user first.',
  behaviour: 'destructive',
  input: { personId, reviewId },
  output: { deleted: done, reviewId: words('Its id.') },
  run: async ({ api }, { personId: id, reviewId: ref }) => {
    const held = pick((await readPerson(api, id)).reviews, ref, 'review');
    await api.text(personPath(id, 'reviews', held.id), { method: 'DELETE' });
    return { deleted: true, reviewId: held.id };
  },
  cli: {
    positionals: ['person', 'reviewId'],
    examples: [
      'livepeople review rm "Priya Nair" 1e7d',
      'livepeople review rm "Priya Nair" 1e7d --json',
    ],
    prints: 'the id of what was deleted',
    text: ({ reviewId: id }) => [`deleted  ${String(id)}`],
  },
});
