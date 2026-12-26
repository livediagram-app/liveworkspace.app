import { ApiError } from '@liveworkspace/api-client';
import { VerbRefusal } from './define';
import { tabFolderStopText } from './tab-folders';

// A run of changes the api failed in the middle of (a 5xx, or no answer), after some had landed: what landed is said,
// so the whole list is never sent again and made twice. Before any has landed the failure throws as ever.
export const PART_WAY = {
  code: 'api_error',
  message:
    'The api failed part way: the next change may or may not have been made, and none after it was. Read what is there before going on.',
} as const;

/**
 * A step of a CLI verb that follows the making of something: its failure says that what was made stands and what is
 * left to do, so the command is never run again whole and makes a second. The exit code stays the failure's own.
 */
export async function onceMade<T>(
  // `made`: what stands ("tab x"); `left`: what did not happen; `hint`: the command that does it.
  { made, left, hint }: { made: string; left: string; hint: string },
  // A refusal of the api's in words, null for any other failure.
  refusalOf: (err: unknown) => { code: string; message: string } | null,
  step: () => Promise<T>,
): Promise<T> {
  try {
    return await step();
  } catch (err) {
    const stop = tabFolderStopText(err);
    const refusal = stop ? { code: 'refused', message: stop } : refusalOf(err);
    const status =
      err instanceof VerbRefusal || err instanceof ApiError ? err.status : refusal ? 400 : 500;
    throw new VerbRefusal({
      status,
      code: refusal?.code ?? PART_WAY.code,
      message: `${made} was made, but ${left}: ${refusal?.message ?? 'the api failed.'}`,
      hint,
    });
  }
}
