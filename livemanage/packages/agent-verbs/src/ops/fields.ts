// The fields several tools share, described once.
import { z } from 'zod';

const DAY_SHAPE = /^\d{4}-\d{2}-\d{2}$/;
export const day = (what: string) =>
  z.string().regex(DAY_SHAPE, 'Give a day as YYYY-MM-DD').describe(`${what} (YYYY-MM-DD).`);
export const personId = z.string().describe('The person’s id, from find_persons, or a share link.');
export const version = z
  .number()
  .int()
  .describe(
    'The version you read. If it has changed since, nothing is saved and you are given the newer one.',
  );

// What an answer holds. The API has checked every value in it, so its rows are described, not checked again.
export const words = (what: string) => z.string().describe(what);
export const row = (what: string) => z.looseObject({}).describe(what);
export const rows = (what: string) => z.array(z.looseObject({})).describe(what);

export const done = z.boolean().describe('Always true: it is done.');
export const url = words('Opens them in livemanage.');
