// `export --all --to <dir> [--format json,svg,png,…]` (each product's docs/specs/015-api/blueprints/cli.md "Pull and
// push", CLI29): every item the token can read, written read-only for backups and docs. `json` is the editor's own
// envelope; the other formats are one file per tab under `<slug>/`. Two items at a time; a rate-limited read waits and
// tries again, up to three times. An item that fails is reported and the rest still go (CLI84).

import type { VerbContext } from '@liveworkspace/agent-verbs/define';
import { ApiError } from '@liveworkspace/api-client';
import { failureOf } from '../app/failure-of';
import { CliError, formatError } from '../cli-error';
import { EXIT, type ExitCode } from '../exit-codes';
import type { CliIo } from '../io';
import { inOrder, quoted, readItem, tabPathOf, type CliItem, type ItemAnswer } from './item';
import { joinPath } from './pull';
import { fileSlug, idSlug } from './pull-file';

const EXPORT_CONCURRENCY = 2;
export const EXPORT_RATE_RETRY_MS = 60_000;
const EXPORT_RATE_RETRIES = 3;

export type ExportInput = { all?: boolean; to: string; format: string };

type Ctx = Pick<VerbContext, 'api' | 'log' | 'sleep' | 'now'>;

// A read, waiting out the token's rate limit: a 429 is tried again after `waitFor`'s time, at most three times (E24).
export const createPatiently =
  (waitFor: (err: ApiError) => number) =>
  async <T>(ctx: Pick<Ctx, 'log' | 'sleep'>, read: () => Promise<T>): Promise<T> => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await read();
      } catch (err) {
        if (!(err instanceof ApiError) || err.status !== 429 || attempt >= EXPORT_RATE_RETRIES)
          throw err;
        const ms = waitFor(err);
        ctx.log(`export rate limited, retry ${attempt + 1} in ${ms} ms`);
        await ctx.sleep(ms);
      }
    }
  };

// A minute, whatever the api asks for.
export const aMinute = () => EXPORT_RATE_RETRY_MS;

// Names unique among their siblings: a name two of them share gets each one's short id after it, or its whole id
// when the short ids are alike too (CLI27).
function uniqueSlugs(items: readonly { id: string; name: string }[]): Map<string, string> {
  const shared = (named: readonly { id: string; slug: string }[]) => {
    const count = new Map<string, number>();
    for (const { slug } of named) count.set(slug, (count.get(slug) ?? 0) + 1);
    return (slug: string) => count.get(slug)! > 1;
  };
  const plain = items.map((item) => ({ id: item.id, slug: fileSlug(item.name, item.id) }));
  const clashes = shared(plain);
  const short = plain.map(({ id, slug }) => ({
    id,
    base: slug,
    slug: clashes(slug) ? `${slug}-${idSlug(id)}` : slug,
  }));
  const stillClashes = shared(short);
  return new Map(
    short.map(({ id, base, slug }) => [id, stillClashes(slug) ? `${base}-${id}` : slug]),
  );
}

export type ExportBinding<Answer, Tab extends { id: string; name: string }> = {
  item: CliItem;
  // A pull file's suffix, which an exported envelope takes too.
  suffix: string;
  // The formats the verb offers, in its own order, and the ones written from a tab's own model: `md` and the like.
  formats: readonly string[];
  texts: Readonly<Record<string, { extension: string; write: (tab: Tab, tabs: Tab[]) => string }>>;
  listAll: (api: VerbContext['api']) => Promise<{ id: string; name: string }[]>;
  // The editor's envelope for one item (the product's model).
  envelopeText: (answer: Answer, tabs: Tab[], now: number) => string;
  patiently: ReturnType<typeof createPatiently>;
};

// The command a product binds, named so its own file can export it: the paths written, and under the collection's own
// name how many items went.
export interface ExportCommand {
  (
    io: CliIo,
    ctx: Ctx,
    host: string,
    input: ExportInput,
  ): Promise<{ paths: string[]; exit: number; [collection: string]: unknown }>;
}

export function createExport<Answer, Tab extends { id: string; name: string }>({
  item,
  suffix,
  formats: offered,
  texts,
  listAll,
  envelopeText,
  patiently,
}: ExportBinding<Answer, Tab>): ExportCommand {
  function formatsOf(list: string): string[] {
    const asked = list
      .split(',')
      .map((f) => f.trim())
      .filter(Boolean);
    const unknown = asked.filter((f) => !offered.includes(f));
    if (unknown.length > 0 || asked.length === 0)
      throw new CliError({
        exit: EXIT.usage,
        code: 'usage',
        message: `unknown format ${unknown[0] ?? '(none)'}`,
        hint: `--format takes ${offered.join(', ')}`,
      });
    return [...new Set(asked)];
  }

  async function exportItem(
    io: CliIo,
    ctx: Ctx,
    itemId: string,
    slug: string,
    dir: string,
    formats: readonly string[],
  ): Promise<string[]> {
    const answer = await patiently(ctx, () => readItem<Answer & ItemAnswer>(item, ctx.api, itemId));
    const tabs: Tab[] = [];
    for (const summary of inOrder(answer.tabs)) {
      const { tab } = await patiently(ctx, () =>
        ctx.api.json<{ tab: Tab }>(tabPathOf(item, answer.id, summary.id)),
      );
      tabs.push({ ...tab, ...(summary.folder ? { folder: summary.folder } : {}) });
    }
    const written: string[] = [];
    const write = async (path: string, data: string) => {
      await io.files.write(path, data);
      written.push(path);
    };
    if (formats.includes('json'))
      await write(joinPath(dir, `${slug}${suffix}`), `${envelopeText(answer, tabs, ctx.now())}\n`);
    const perTab = formats.filter((f) => f !== 'json');
    if (perTab.length === 0) return written;
    const tabDir = joinPath(dir, slug);
    await io.files.mkdir(tabDir);
    const tabSlugs = uniqueSlugs(tabs);
    for (const tab of tabs) {
      const base = joinPath(tabDir, tabSlugs.get(tab.id)!);
      // One render a tab, however many formats are drawn from it: svg,png read it once, not once a format.
      let render: string | null = null;
      for (const format of perTab) {
        const text = texts[format];
        if (text) {
          await write(`${base}.${text.extension}`, text.write(tab, tabs));
          continue;
        }
        render ??= (
          await patiently(ctx, () =>
            ctx.api.text(`${tabPathOf(item, answer.id, tab.id)}/render.svg`),
          )
        ).body;
        if (format === 'svg') await write(`${base}.svg`, render);
        else {
          const { writePicture } = await import('../png');
          const path = `${base}.png`;
          written.push((await writePicture(io, path, render, 'png', item.product.npmPackage)).path);
        }
      }
    }
    return written;
  }

  return async function exportAll(io: CliIo, ctx: Ctx, host: string, input: ExportInput) {
    if (!input.all)
      throw new CliError({
        exit: EXIT.usage,
        code: 'usage',
        message: `export writes every ${item.noun}: add --all`,
        hint: `one ${item.word}: ${item.product.name} pull <${item.arg}>`,
      });
    const formats = formatsOf(input.format);
    const items = await patiently(ctx, () => listAll(ctx.api));
    const slugs = uniqueSlugs(items);
    await io.files.mkdir(input.to);
    ctx.log(`export ${items.length} ${item.collection} as ${formats.join(',')}`);
    const results = new Array<string[] | null>(items.length).fill(null);
    let exit: ExitCode = EXIT.done;
    let next = 0;
    const worker = async () => {
      while (next < items.length) {
        const index = next++;
        const { id, name } = items[index]!;
        try {
          results[index] = await exportItem(io, ctx, id, slugs.get(id)!, input.to, formats);
        } catch (err) {
          const failure = failureOf(err, host, item.product);
          io.stderr(
            formatError({ ...failure, message: `${quoted(name)}: ${failure.message}` }, false),
          );
          if (failure.exit > exit) exit = failure.exit;
        }
      }
    };
    await Promise.all(Array.from({ length: EXPORT_CONCURRENCY }, worker));
    const done = results.filter((r): r is string[] => r !== null);
    return { paths: done.flat(), [item.collection]: done.length, exit };
  };
}
