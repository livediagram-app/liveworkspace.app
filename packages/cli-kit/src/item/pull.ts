// `pull <item> [--to <dir>] [--svg]` (each product's docs/specs/015-api/blueprints/cli.md "Pull and push", CLI27): the
// item and every tab with its revision, written as a pull file, each tab kept as a read copy where the CLI keeps them;
// `--svg` adds a drawing per tab.

import type { ReadCopies } from '@liveworkspace/agent-verbs/copies';
import type { VerbContext } from '@liveworkspace/agent-verbs/define';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { CliError } from '../cli-error';
import { EXIT } from '../exit-codes';
import type { CliIo } from '../io';
import {
  inOrder,
  quoted,
  readItem,
  refOf,
  tabPathOf,
  type CliItem,
  type ItemAnswer,
  type ItemInput,
} from './item';
import {
  fileSlug,
  idSlug,
  type FileTab,
  type PulledTab,
  type PullFiles,
  type TabHashes,
} from './pull-file';

export type PullInput = ItemInput & { to?: string; svg?: boolean; force?: boolean };

export const joinPath = (dir: string, name: string) => `${withoutTrailingSlashes(dir)}/${name}`;

type Ctx<Tab extends FileTab> = VerbContext<ReadCopies<Tab>>;

export type SnapshotBinding<Answer extends ItemAnswer, Fields, Tab extends FileTab> = {
  item: CliItem;
  // The item's own fields its envelope keeps, its tabs aside.
  fieldsOf: (answer: Answer) => Fields;
  tabHashes: (tab: Tab) => Promise<TabHashes>;
  // The revision a tab's ETag names (the product's api-schema).
  revOfEtag: (etag: string | null) => number | null;
};

// The read a product binds, named so its own file can export it.
export interface SnapshotReader<Fields, Tab extends FileTab> {
  (
    ctx: Ctx<Tab>,
    itemId: string,
  ): Promise<{ fields: Fields; tabs: Tab[]; pulled: Record<string, PulledTab> }>;
}

// An item as `pull` reads it: its envelope fields, then every tab's plain read with its ETag revision, in `orderIndex`
// order, each kept as a read copy (CLI24) and hashed as written.
export function createSnapshot<
  Answer extends ItemAnswer,
  Fields extends { id: string; name: string },
  Tab extends FileTab,
>({
  item,
  fieldsOf,
  tabHashes,
  revOfEtag,
}: SnapshotBinding<Answer, Fields, Tab>): SnapshotReader<Fields, Tab> {
  return async function readSnapshot(ctx: Ctx<Tab>, itemId: string) {
    const answer = await readItem<Answer>(item, ctx.api, itemId);
    const tabs: Tab[] = [];
    const pulled: Record<string, PulledTab> = {};
    for (const summary of inOrder(answer.tabs)) {
      const { body, etag } = await ctx.api.text(tabPathOf(item, answer.id, summary.id));
      const rev = revOfEtag(etag);
      if (rev === null)
        throw new CliError({
          exit: EXIT.failure,
          code: 'no_revision',
          message: `the host named no revision for tab ${quoted(summary.name)}`,
        });
      const plain = (JSON.parse(body) as { tab: Tab }).tab;
      await ctx.copies?.record(answer.id, summary.id, { rev, tab: plain });
      // Each with its folder on the item when it has one.
      const tab = { ...plain, ...(summary.folder ? { folder: summary.folder } : {}) };
      tabs.push(tab);
      pulled[summary.id] = { rev, ...(await tabHashes(tab)) };
    }
    return { fields: fieldsOf(answer), tabs, pulled };
  };
}

export type PullBinding<File, Fields, Tab extends FileTab> = {
  item: CliItem;
  files: PullFiles<File, Tab>;
  resolveItem: (
    api: Ctx<Tab>['api'],
    ref: string,
    host: string,
    log: (line: string) => void,
  ) => Promise<{ id: string; shareCode?: string | null }>;
  readSnapshot: SnapshotReader<Fields, Tab>;
  // The file as the product's envelope lays it out.
  fileFor: (
    fields: Fields,
    tabs: Tab[],
    sync: { host: string; pulledAt: number; tabs: Record<string, PulledTab> },
  ) => NoInfer<File>;
  // What of a tab `push` never sends, as its notices list it; null for a CLI that sends nothing back.
  unsent: string | null;
};

// The command a product binds, named so its own file can export it.
export interface PullCommand<Tab extends FileTab> {
  (io: CliIo, ctx: Ctx<Tab>, input: PullInput): Promise<{ paths: string[] }>;
}

export function createPull<File, Fields extends { id: string; name: string }, Tab extends FileTab>({
  item,
  files,
  resolveItem,
  readSnapshot,
  fileFor,
  unsent,
}: PullBinding<File, Fields, Tab>): PullCommand<Tab> {
  const cli = item.product.name;

  // `<slug>.<cli>.json`, or `<slug>-<id8>` when the file there is another item's (CLI27); `there` is this item's pull
  // file already at that path.
  async function pullPath(io: CliIo, dir: string, { id, name }: Fields) {
    const ownFile = (text: string | null) => {
      const parsed = text === null ? null : files.parse(text);
      return parsed?.ok && files.itemOf(parsed.file).id === id ? parsed.file : null;
    };
    const slug = fileSlug(name, id);
    const plain = joinPath(dir, `${slug}${files.suffix}`);
    const existing = await io.files.read(plain);
    const there = ownFile(existing);
    if (existing === null || there) return { path: plain, slug, there };
    const own = `${slug}-${idSlug(id)}`;
    const path = joinPath(dir, `${own}${files.suffix}`);
    return { path, slug: own, there: ownFile(await io.files.read(path)) };
  }

  // A pull never drops edits made to the file since its pull (CLI27a): the file there, changed, is refused unless
  // `--force` says to drop them. The hint names `push` only when push would send something: a file whose only changes
  // are ones push never sends (CLI28) named `push`, which answered "nothing to push" and left the pull refused until
  // `--force`.
  async function refuseChanged(path: string, file: File | null, input: PullInput) {
    if (!file || input.force) return;
    const hashes: Record<string, TabHashes> = {};
    for (const tab of files.itemOf(file).tabs) hashes[tab.id] = await files.tabHashes(tab);
    if (!files.isLocallyChanged(file, hashes)) return;
    const drop = `${cli} pull ${quoted(refOf(item, input))} --force`;
    if (unsent === null)
      throw new CliError({
        exit: EXIT.rejected,
        code: 'changed_here',
        message: `${path} was changed here since it was pulled; not overwritten`,
        hint: `drop those changes: ${drop}`,
      });
    const recorded = files.syncOf(file).tabs;
    const pushable = Object.entries(hashes).some(
      ([id, h]) => recorded[id] === undefined || h.hash !== recorded[id].hash,
    );
    throw new CliError({
      exit: EXIT.rejected,
      code: 'unpushed_changes',
      message: pushable
        ? `${path} changed here and is not pushed; not overwritten`
        : `${path} changed here (a tab's ${unsent}, or a tab removed), which push does not send; not overwritten`,
      hint: pushable
        ? `send it: ${cli} push ${path}, or drop it: ${drop}`
        : `drop those changes: ${drop}`,
    });
  }

  return async function pullItem(
    io: CliIo,
    ctx: Ctx<Tab>,
    input: PullInput,
  ): Promise<{ paths: string[] }> {
    const resolved = await resolveItem(ctx.api, refOf(item, input), ctx.host, ctx.log);
    if (resolved.shareCode) ctx.useShareCode(resolved.shareCode);
    const { fields, tabs, pulled } = await readSnapshot(ctx, resolved.id);
    const dir = input.to ?? io.cwd;
    await io.files.mkdir(dir);
    const { path, slug, there } = await pullPath(io, dir, fields);
    await refuseChanged(path, there, input);
    const sync = { host: ctx.host, pulledAt: ctx.now(), tabs: pulled };
    await io.files.write(path, files.text(fileFor(fields, tabs, sync)));
    ctx.log(`pull ${fields.id} ${tabs.length} tabs`);
    const paths = [path];
    if (input.svg) {
      const taken = new Set<string>();
      for (const tab of tabs) {
        const name = fileSlug(tab.name, tab.id);
        const tabSlug = taken.has(name) ? `${name}-${idSlug(tab.id)}` : name;
        taken.add(tabSlug);
        const { body } = await ctx.api.text(`${tabPathOf(item, fields.id, tab.id)}/render.svg`);
        const svgPath = joinPath(dir, `${slug}.${tabSlug}.svg`);
        await io.files.write(svgPath, body);
        paths.push(svgPath);
      }
    }
    return { paths };
  };
}
