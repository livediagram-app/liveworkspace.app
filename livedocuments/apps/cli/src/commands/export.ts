// `export --all --to <dir> [--format json,svg,png,md]` (docs/specs/015-api/blueprints/cli.md "Pull and push",
// CLI29): @liveworkspace/cli-kit's, over this product's envelope and its own text formats.

import { EXPORT_FORMATS, listAllDocuments } from '@livedocuments/agent-verbs';
import {
  articleTabMarkdown,
  pagesOf,
  tabPageKind,
  tabToMarkdownText,
  documentToEnvelopeText,
  type Tab,
} from '@livedocuments/document';
import { aMinute, createExport, createPatiently } from '@liveworkspace/cli-kit/item/export';
import { ITEM } from '../item';
import { PULL_FILES } from '../sync/pull-file';

export type { ExportInput } from '@liveworkspace/cli-kit/item/export';

// A tab as Markdown: an article as its writing, any other tab as its elements.
function tabMarkdown(tab: Tab): string {
  const pages = pagesOf(tab);
  return pages.length > 0 && tabPageKind(pages) === 'article'
    ? articleTabMarkdown(tab).markdown
    : tabToMarkdownText(tab);
}

export const exportAll = createExport({
  item: ITEM,
  suffix: PULL_FILES.suffix,
  formats: EXPORT_FORMATS,
  texts: { md: { extension: 'md', write: tabMarkdown } },
  listAll: listAllDocuments,
  envelopeText: documentToEnvelopeText,
  patiently: createPatiently(aMinute),
});
