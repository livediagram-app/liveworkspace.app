// `export <knowledgebase> <dir>` is one knowledgebase as a folder of Markdown (knowledge-export.ts).
// `export --all --to <dir> [--format json,svg,png,md]` (docs/specs/015-api/blueprints/cli.md "Pull and push", CLI29) is
// @liveworkspace/cli-kit's, over this product's envelope and its pages as Markdown.

import { EXPORT_FORMATS, listAllDocuments, type VerbContext } from '@liveknowledge/agent-verbs';
import {
  articleTabMarkdown,
  pagesOf,
  tabPageKind,
  tabToMarkdownText,
  withTabPageLinkTitles,
  documentToEnvelopeText,
  type Tab,
} from '@liveknowledge/document';
import { CliError } from '@liveworkspace/cli-kit/cli-error';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { aMinute, createExport, createPatiently } from '@liveworkspace/cli-kit/item/export';
import { ITEM } from '../item';
import { PULL_FILES } from '../sync/pull-file';

export const EXPORT_RATE_RETRY_MAX_MS = 120_000;

export type ExportInput = {
  doc?: string;
  dir?: string;
  all?: boolean;
  to?: string;
  format: string;
};

// A 429 is tried again after the api's Retry-After (a minute where it gives none), never less than a second and never
// more than two minutes.
export const patiently = createPatiently((err) =>
  Math.min(Math.max(err.retryAfterMs ?? aMinute(), 1_000), EXPORT_RATE_RETRY_MAX_MS),
);

// A tab as Markdown: an article as its writing, its links by the titles their pages have now; any other tab as its
// elements.
function tabMarkdown(tab: Tab, tabs: Tab[]): string {
  const pages = pagesOf(tab);
  if (pages.length === 0 || tabPageKind(pages) !== 'article') return tabToMarkdownText(tab);
  const titles = new Map(tabs.map((t) => [t.id, t.name]));
  return articleTabMarkdown(withTabPageLinkTitles(tab, (page) => titles.get(page))).markdown;
}

const exportEvery = createExport({
  item: ITEM,
  suffix: PULL_FILES.suffix,
  formats: EXPORT_FORMATS,
  texts: { md: { extension: 'md', write: tabMarkdown } },
  listAll: listAllDocuments,
  envelopeText: documentToEnvelopeText,
  patiently,
});

export async function exportAll(
  io: CliIo,
  ctx: VerbContext,
  host: string,
  input: ExportInput,
): Promise<unknown> {
  // One knowledgebase as a folder of Markdown (knowledge-export.ts); `--all` is every one, as --format says.
  if (!input.all) {
    // `--to` names the folder too, as it does for --all.
    const dir = input.dir ?? input.to;
    if (input.doc === undefined || dir === undefined)
      throw new CliError({
        exit: EXIT.usage,
        code: 'usage',
        message: 'export needs a knowledgebase and a folder, or --all --to <dir>',
        hint: 'liveknowledge export <knowledgebase> <dir>',
      });
    const { exportKnowledgebase } = await import('./knowledge-export');
    return exportKnowledgebase(io, ctx, { doc: input.doc, dir });
  }
  const to = input.to ?? input.doc;
  if (to === undefined)
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: 'export --all needs somewhere to write: --to <dir>',
      hint: 'liveknowledge export --all --to backup',
    });
  return exportEvery(io, ctx, host, { all: true, to, format: input.format });
}
