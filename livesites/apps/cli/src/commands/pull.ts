// `pull <site> [--to <dir>] [--svg]` (docs/specs/015-api/blueprints/cli.md "Pull", CLI27): the site and
// every tab with its revision, written as a pull file; `--svg` adds a drawing per tab.

import { resolveSite, tabPath, type VerbContext } from '@livesites/agent-verbs';
import { SITE_ENVELOPE_KIND, SITE_SCHEMA_VERSION } from '@livesites/design';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { CliError } from '../output/cli-error';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import {
  fileSlug,
  idSlug,
  isLocallyChanged,
  parsePullFile,
  PULL_FILE_SUFFIX,
  pullFileText,
  tabHashes,
  type PullFile,
} from '../sync/pull-file';
import { readSiteSnapshot } from './snapshot';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';

export type PullInput = { site: string; to?: string; svg?: boolean; force?: boolean };

const joinPath = (dir: string, name: string) => `${withoutTrailingSlashes(dir)}/${name}`;

// `<slug>.livesites.json`, or `<slug>-<id8>` when the file there is another site's (CLI27); `there` is this
// site's pull file already at that path.
async function pullPath(io: CliIo, dir: string, siteItem: { id: string; name: string }) {
  const slug = fileSlug(siteItem.name, siteItem.id);
  const plain = joinPath(dir, `${slug}${PULL_FILE_SUFFIX}`);
  const existing = await io.files.read(plain);
  if (existing === null) return { path: plain, slug, there: null };
  const there = parsePullFile(existing);
  if (there.ok && there.file.site.id === siteItem.id)
    return { path: plain, slug, there: there.file };
  const own = `${slug}-${idSlug(siteItem.id)}`;
  const path = joinPath(dir, `${own}${PULL_FILE_SUFFIX}`);
  const text = await io.files.read(path);
  const parsed = text === null ? null : parsePullFile(text);
  const mine = parsed?.ok && parsed.file.site.id === siteItem.id ? parsed.file : null;
  return { path, slug: own, there: mine };
}

// A pull never drops edits made to the file since its pull (CLI27a): the file there, changed here, is refused unless
// `--force` says to drop them. Nothing sends them back: a site is changed with `site change`.
async function refuseChanged(path: string, file: PullFile | null, input: PullInput) {
  if (!file || input.force) return;
  const hashes: Record<string, { hash: string; settingsHash: string }> = {};
  for (const tab of file.site.tabs) hashes[tab.id] = await tabHashes(tab);
  if (!isLocallyChanged(file, hashes)) return;
  throw new CliError({
    exit: EXIT.rejected,
    code: 'changed_here',
    message: `${path} was changed here since it was pulled; not overwritten`,
    hint: `drop those changes: livesites pull ${JSON.stringify(input.site)} --force`,
  });
}

export async function pullSite(
  io: CliIo,
  ctx: VerbContext,
  input: PullInput,
): Promise<{ paths: string[] }> {
  const resolved = await resolveSite(ctx.api, input.site, ctx.host, ctx.log);
  if (resolved.shareCode) ctx.useShareCode(resolved.shareCode);
  const { site: siteItem, tabs, pulled } = await readSiteSnapshot(ctx, resolved.id);
  const dir = input.to ?? io.cwd;
  await io.files.mkdir(dir);
  const { path, slug, there } = await pullPath(io, dir, siteItem);
  await refuseChanged(path, there, input);
  const file: PullFile = {
    kind: SITE_ENVELOPE_KIND,
    schemaVersion: SITE_SCHEMA_VERSION,
    exportedAt: ctx.now(),
    site: { ...siteItem, tabs },
    livesitesSync: { host: ctx.host, pulledAt: ctx.now(), tabs: pulled },
  };
  await io.files.write(path, pullFileText(file));
  ctx.log(`pull ${siteItem.id} ${tabs.length} tabs`);
  const paths = [path];
  if (input.svg) {
    const taken = new Set<string>();
    for (const tab of tabs) {
      const name = fileSlug(tab.name, tab.id);
      const tabSlug = taken.has(name) ? `${name}-${idSlug(tab.id)}` : name;
      taken.add(tabSlug);
      const { body } = await ctx.api.text(`${tabPath(siteItem.id, tab.id)}/render.svg`);
      const svgPath = joinPath(dir, `${slug}.${tabSlug}.svg`);
      await io.files.write(svgPath, body);
      paths.push(svgPath);
    }
  }
  return { paths };
}
