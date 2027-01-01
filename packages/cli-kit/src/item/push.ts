// `push <file>` (each product's docs/specs/015-api/blueprints/cli.md "Pull and push", CLI28): each tab whose elements
// changed in a pull file goes back as a `replace` changeset based on its pulled revision, strictly, so a tab changed on
// the server since is refused as stale and nothing is overwritten blindly. A tab the item lacks is created. Only
// elements travel: changed settings and a tab gone from the file are named, never applied. The file's revisions and
// hashes follow the tabs that landed.

import type { ReadCopies } from '@liveworkspace/agent-verbs/copies';
import { VerbRefusal, type VerbContext } from '@liveworkspace/agent-verbs/define';
import type { WriteFlags } from '@liveworkspace/agent-verbs/write';
import { failureOf } from '../app/failure-of';
import { CliError, formatError } from '../cli-error';
import { EXIT, type ExitCode } from '../exit-codes';
import { sameHost } from '../hosts';
import type { CliIo } from '../io';
import { unsentFields } from '../unsent-fields';
import { quoted, readItem, type CliItem } from './item';
import type { FileTab, PullFiles, TabHashes } from './pull-file';

export type PushInput = { file: string; dryRun?: boolean; summary?: string; waitHeld?: number };

type Ctx<Tab extends FileTab> = VerbContext<ReadCopies<Tab>>;

export type PushBinding<File, Tab extends FileTab> = {
  item: CliItem;
  files: PullFiles<File, Tab>;
  // One tab's changeset (the product's agent-verbs).
  submit: (
    ctx: Ctx<Tab>,
    target: { itemId: string; tabId: string; tabName: string },
    replace: { elements: Tab['elements']; name?: string },
    flags: WriteFlags,
  ) => Promise<{ text: string; changeset: { rev: number } | null }>;
  // What of a tab push never sends, as its notices list it.
  unsent: string;
  // Writing kept outside a tab's elements: the field it sits in, and whether a tab has any. Null where there is none.
  writing: { field: string; holds: (tab: Tab) => boolean } | null;
};

// The command a product binds, named so its own file can export it.
export interface PushCommand<Tab extends FileTab> {
  (
    io: CliIo,
    ctx: Ctx<Tab>,
    host: string,
    input: PushInput,
  ): Promise<{ lines: string[]; exit: number }>;
}

type TabPlan<Tab> = { tab: Tab; create: boolean; hashes: TabHashes };

export function createPush<File, Tab extends FileTab>({
  item,
  files,
  submit,
  unsent,
  writing,
}: PushBinding<File, Tab>): PushCommand<Tab> {
  const cli = item.product.name;

  async function readPullFile(io: CliIo, path: string): Promise<File> {
    const text = await io.files.read(path);
    if (text === null)
      throw new CliError({ exit: EXIT.usage, code: 'usage', message: `no file ${path}` });
    const parsed = files.parse(text);
    if (!parsed.ok)
      throw new CliError({
        exit: EXIT.rejected,
        code: 'invalid_pull_file',
        message: `${path}: ${parsed.message}`,
        hint: `pull it again: ${cli} pull <${item.arg}>`,
      });
    return parsed.file;
  }

  // What the file asks for, tab by tab; notices for everything that does not travel.
  async function planOf(ctx: Ctx<Tab>, file: File, onServer: Set<string>): Promise<TabPlan<Tab>[]> {
    const { tabs: pulled } = files.syncOf(file);
    const { tabs } = files.itemOf(file);
    const plans: TabPlan<Tab>[] = [];
    for (const tab of tabs) {
      const hashes = await files.tabHashes(tab);
      const was = pulled[tab.id];
      const create = !was || !onServer.has(tab.id);
      if (was && !create && hashes.settingsHash !== was.settingsHash)
        ctx.notice(`not pushed: the ${unsent} of tab ${quoted(tab.name)}`);
      if (create && writing?.holds(tab))
        ctx.notice(`not pushed: the writing of tab ${quoted(tab.name)}, which is made without it`);
      // A tab made here takes its name and elements alone: the rest of what the file sets on it is named.
      const left = create ? unsentFields(tab, writing ? [writing.field] : []) : [];
      if (left.length > 0)
        ctx.notice(
          `not pushed: ${left.join(', ')} of tab ${quoted(tab.name)}, which is made from its name and elements`,
        );
      if (create || hashes.hash !== was.hash) plans.push({ tab, create, hashes });
    }
    const inFile = new Set(tabs.map((t) => t.id));
    for (const id of Object.keys(pulled))
      if (!inFile.has(id) && onServer.has(id)) ctx.notice(`not pushed: removing tab ${id}`);
    return plans;
  }

  return async function pushFile(
    io: CliIo,
    ctx: Ctx<Tab>,
    host: string,
    input: PushInput,
  ): Promise<{ lines: string[]; exit: number }> {
    const file = await readPullFile(io, input.file);
    const sync = files.syncOf(file);
    if (!sameHost(sync.host, host))
      throw new CliError({
        exit: EXIT.usage,
        code: 'usage',
        message: `${input.file} was pulled from ${sync.host}, not ${host}`,
        hint: `${cli} push ${input.file} --host ${sync.host}`,
      });
    const itemId = files.itemOf(file).id;
    const { tabs: onServer } = await readItem(item, ctx.api, itemId);
    const plans = await planOf(ctx, file, new Set(onServer.map((t) => t.id)));
    ctx.log(`push ${itemId} ${plans.length} changed tabs`);
    if (plans.length === 0) return { lines: ['nothing to push'], exit: EXIT.done };
    const lines: string[] = [];
    let exit: ExitCode = EXIT.done;
    let landed = false;
    const flags: WriteFlags = {
      ...(input.dryRun ? { dryRun: true } : {}),
      ...(input.summary ? { summary: input.summary } : {}),
      ...(input.waitHeld ? { waitHeld: input.waitHeld } : {}),
    };
    for (const { tab, create, hashes } of plans) {
      const target = { itemId, tabId: tab.id, tabName: tab.name };
      const pulled = sync.tabs[tab.id];
      let response: Awaited<ReturnType<typeof submit>>;
      try {
        response = await submit(
          ctx,
          target,
          create ? { elements: tab.elements, name: tab.name } : { elements: tab.elements },
          create ? { ...flags, base: null } : { ...flags, base: pulled!.rev, strict: true },
        );
      } catch (err) {
        if (err instanceof VerbRefusal && err.code === 'stale_tab') {
          lines.push(`! stale tab ${quoted(tab.name)}: changed on the host since the pull`);
          exit = EXIT.conflict;
          continue;
        }
        const failure = failureOf(err, host, item.product);
        io.stderr(formatError(failure, false));
        if (exit !== EXIT.conflict && failure.exit > exit) exit = failure.exit;
        continue;
      }
      lines.push(`tab ${quoted(tab.name)}`, ...response.text.split('\n'));
      if (input.dryRun) continue;
      // "Nothing changed" writes no revision: the tab keeps the one it was pulled at. The settings stay as pulled,
      // since they were not sent: a rename keeps being named until the file is pulled again.
      sync.tabs[tab.id] = {
        rev: response.changeset?.rev ?? pulled!.rev,
        hash: hashes.hash,
        settingsHash: pulled?.settingsHash ?? hashes.settingsHash,
      };
      landed = true;
    }
    if (landed) await io.files.write(input.file, files.text(file));
    // A stale tab changed on the host since the pull: say how to bring the file up to date (pull refuses to overwrite
    // unpushed changes unless --force).
    if (exit === EXIT.conflict)
      io.stderr(
        `hint: see the host's version beside yours: ${cli} pull ${itemId} --to <another folder>; redo your edits on it, or drop them: ${cli} pull ${itemId} --force\n`,
      );
    return { lines, exit };
  };
}
