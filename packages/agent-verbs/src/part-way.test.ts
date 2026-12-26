import { ApiError } from '@liveworkspace/api-client';
import { describe, expect, it } from 'vitest';
import { VerbRefusal } from './define';
import { onceMade } from './part-way';
import { TabFolderStop } from './tab-folders';

// A step after a CLI verb made something ("Say what stands"): the failure names it, and the exit code stays its own.

const what = { made: 'tab t9', left: 'it is in no folder', hint: 'acme tab folder' };
const none = () => null;
const failing = (err: unknown, refusalOf: Parameters<typeof onceMade>[1] = none) =>
  onceMade(what, refusalOf, () => Promise.reject(err)).catch((e: unknown) => e);

describe('onceMade', () => {
  it('passes the step’s answer on', async () => {
    expect(await onceMade(what, none, async () => 'Plans')).toBe('Plans');
  });

  it('says what stands, why the rest was not done, and what does it', async () => {
    const down = await failing(new ApiError(503, 'down'));
    expect(down).toBeInstanceOf(VerbRefusal);
    expect(down).toMatchObject({
      status: 503,
      code: 'api_error',
      message: 'tab t9 was made, but it is in no folder: the api failed.',
      hint: 'acme tab folder',
    });
    expect(await failing(new TabFolderStop('No folder.'))).toMatchObject({
      status: 400,
      message: 'tab t9 was made, but it is in no folder: No folder.',
    });
    expect(
      await failing(new ApiError(409, ''), () => ({ code: 'held', message: 'Held.' })),
    ).toMatchObject({ status: 409, code: 'held', message: expect.stringContaining('Held.') });
    expect(await failing(new Error('offline'))).toMatchObject({ status: 500 });
  });
});
