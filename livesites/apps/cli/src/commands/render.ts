// `tab render` (docs/specs/015-api/blueprints/cli.md "Previews", CLI30): a tab as the api draws it (render.svg),
// written as SVG or PNG; `--page` draws one page (`?page=`), and a site is drawn at `--breakpoint`.

import { tabOf, tabPath, type VerbContext } from '@livesites/agent-verbs';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { CliError } from '../output/cli-error';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import { pictureLine, writePicture } from '@liveworkspace/cli-kit/png';
import { PRODUCT } from '../product';

type PictureFlags = { png?: string; svg?: string };
export type RenderInput = {
  site: string;
  tab?: string;
  page?: string;
  breakpoint?: string;
} & PictureFlags;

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
  input: RenderInput,
): Promise<{ lines: string[] }> {
  const target = targetOf(input);
  const { site: siteItem, tab } = await tabOf(ctx, input.site, input.tab);
  const query = new URLSearchParams();
  if (input.page !== undefined) query.set('page', input.page);
  if (input.breakpoint !== undefined) query.set('breakpoint', input.breakpoint);
  // A PNG is drawn by resvg, so a site's pictures come within what it reads and holds.
  if (target.format === 'png') query.set('for', 'png');
  const asked = query.size ? `?${query}` : '';
  const { body } = await ctx.api
    .text(`${tabPath(siteItem.id, tab.id)}/render.svg${asked}`)
    .catch((err: unknown) => {
      // A page the tab does not hold is the api's 404 on a tab it found: say which, and where the pages are listed.
      if (input.page !== undefined && (err as { status?: number }).status === 404)
        throw new CliError({
          exit: EXIT.notFound,
          code: 'not_found',
          message: `"${tab.name}" has no page ${JSON.stringify(input.page)}`,
          hint: `the site and its pages: livesites site outline ${JSON.stringify(input.site)}`,
        });
      throw err;
    });
  return {
    lines: [
      pictureLine(await writePicture(io, target.path, body, target.format, PRODUCT.npmPackage)),
    ],
  };
}
