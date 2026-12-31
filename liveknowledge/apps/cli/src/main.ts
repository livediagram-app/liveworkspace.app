// The CLI from argv to an exit code (docs/specs/015-api/blueprints/cli.md "One command"): @liveworkspace/cli-kit's run,
// bound to this product's verbs, guides, help and handlers.

import {
  GUIDE_TOPIC_NAMES,
  GUIDE_TOPICS,
  renderSkill,
  SKILL_DIRECTORIES,
  SKILL_NAME,
  workbenchNameOf,
  workbenchOriginOf,
} from '@liveknowledge/agent-verbs';
import { DOCUMENT_FORMAT } from '@liveknowledge/api-schema';
import type { Tab } from '@liveknowledge/document';
import { fileReadCopies } from '@liveworkspace/cli-kit/app/read-copies';
import { createRun } from '@liveworkspace/cli-kit/app/run';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { exportAll, type ExportInput } from './commands/export';
import type { KnowledgeImportInput } from './commands/knowledge-import';
import { pullDocument, type PullInput } from './commands/pull';
import { pullFileOf, pullFileView, type ViewInput } from './commands/pull-file-views';
import { pushFile, type PushInput } from './commands/push';
import { waitFor, type WaitInput } from './commands/wait';
import { watch, type WatchInput } from './commands/watch';
import { route } from './dispatch/route';
import { resourceHelp, topHelp, verbHelp } from './help/help';
import { inCliWords } from './output/tool-names';
import { PRODUCT } from './product';

export const run = createRun<CliIo, Tab>({
  product: PRODUCT,
  items: {
    collection: 'documents',
    words: 'documents',
    formatKey: 'documentFormat',
    format: DOCUMENT_FORMAT,
  },
  route,
  help: { topHelp, resourceHelp, verbHelp },
  guides: { names: GUIDE_TOPIC_NAMES, topics: GUIDE_TOPICS },
  skill: { name: SKILL_NAME, directories: SKILL_DIRECTORIES, render: renderSkill },
  pairing: { itemScope: 'document', originOf: workbenchOriginOf, nameOf: workbenchNameOf },
  words: inCliWords,
  // A pull file named as <doc> is read offline (CLI70).
  pullFile: async (io, verb, input, log) => {
    const file = await pullFileOf(io, input);
    return file ? { output: pullFileView(verb, input as ViewInput, file, io.now(), log) } : null;
  },
  readCopies: fileReadCopies,
  prepare: async () => null,
  commands: {
    'tab.render': async ({ io, ctx }, input) => {
      const { renderTab } = await import('./commands/render');
      return renderTab(io, ctx, input as { doc: string; tab?: string; png?: string; svg?: string });
    },
    export: ({ io, ctx, profile }, input) => exportAll(io, ctx, profile.host, input as ExportInput),
    import: async ({ io, ctx }, input) => {
      const { importKnowledge } = await import('./commands/knowledge-import');
      return importKnowledge(io, ctx, input as KnowledgeImportInput);
    },
    pull: ({ io, ctx }, input) => pullDocument(io, ctx, input as PullInput),
    push: ({ io, ctx, profile }, input) => pushFile(io, ctx, profile.host, input as PushInput),
    wait: ({ io, ctx, apiBase }, input) => waitFor(io, ctx, apiBase, input as WaitInput),
    watch: ({ io, ctx, apiBase, json }, input) =>
      watch(io, ctx, apiBase, input as WatchInput, json),
  },
});
