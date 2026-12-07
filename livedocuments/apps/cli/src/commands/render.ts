// `tab render` (docs/specs/015-api/blueprints/cli.md "Previews", CLI30): a tab as the api draws it (render.svg),
// written as SVG or PNG.

import { tabOf, tabPath, type VerbContext } from '@livedocuments/agent-verbs';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { CliError } from '../output/cli-error';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import { pictureLine, writePicture } from '../render/png';

type PictureFlags = { png?: string; svg?: string };

// Exactly one of --png and --svg: where to write, and as what.
function targetOf(flags: PictureFlags): { path: string; format: 'png' | 'svg' } {
  if ((flags.png === undefined) === (flags.svg === undefined))
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: 'give --png <file> or --svg <file>, one of them',
    });
  return flags.png !== undefined
    ? { path: flags.png, format: 'png' }
    : { path: flags.svg!, format: 'svg' };
}

export async function renderTab(
  io: CliIo,
  ctx: VerbContext,
  input: { doc: string; tab?: string; page?: number } & PictureFlags,
): Promise<{ lines: string[] }> {
  const target = targetOf(input);
  const { document, tab } = await tabOf(ctx, input.doc, input.tab);
  const page = input.page === undefined ? '' : `?page=${input.page}`;
  const { body } = await ctx.api
    .text(`${tabPath(document.id, tab.id)}/render.svg${page}`)
    .catch((err: unknown) => {
      // A page past the tab's last is the api's 404 on a tab it found: say which.
      if (input.page !== undefined && (err as { status?: number }).status === 404)
        throw new CliError({
          exit: EXIT.notFound,
          code: 'not_found',
          message: `"${tab.name}" has no page ${input.page}`,
          hint: `its pages: livedocuments page ls ${JSON.stringify(input.doc)} --tab ${JSON.stringify(tab.name)}`,
        });
      throw err;
    });
  return { lines: [pictureLine(await writePicture(io, target.path, body, target.format))] };
}
