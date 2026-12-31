// The CLI from argv to an exit code (docs/specs/015-api/blueprints/cli.md "One command"): @liveworkspace/cli-kit's run,
// bound to this product's verbs, guides, help and handlers.

import {
  graphLint,
  GUIDE_TOPIC_NAMES,
  GUIDE_TOPICS,
  renderSkill,
  SKILL_DIRECTORIES,
  SKILL_NAME,
  workbenchNameOf,
  workbenchOriginOf,
} from '@livediagram/agent-verbs';
import type { LinkFile } from '@livediagram/repository-link';
import { DOCUMENT_FORMAT } from '@livediagram/api-schema';
import type { Tab } from '@livediagram/document';
import { fileReadCopies } from '@liveworkspace/cli-kit/app/read-copies';
import { createRun } from '@liveworkspace/cli-kit/app/run';
import { inputReader } from '@liveworkspace/cli-kit/input';
import { exportAll, type ExportInput } from './commands/export';
import type { FromCodeInput } from './commands/from-code';
import { linkInit, linkLs, linksFor, linkStatus } from './commands/link';
import { pullDocument, type PullInput } from './commands/pull';
import { pullFileOf, pullFileView, type ViewInput } from './commands/pull-file-views';
import { pushFile, type PushInput } from './commands/push';
import type { ReviewInput } from './commands/review';
import { syncLinks } from './commands/sync';
import { waitFor, type WaitInput } from './commands/wait';
import { watch, type WatchInput } from './commands/watch';
import { route } from './dispatch/route';
import { resourceHelp, topHelp, verbHelp } from './help/help';
import type { CliIo } from './io';
import { inCliWords } from './output/tool-names';
import { PRODUCT } from './product';

// The verbs that act on the repository links at or below the working directory.
const LINKED_VERBS = ['link.status', 'link.ls', 'sync'];

export const run = createRun<CliIo, Tab, readonly LinkFile[]>({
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
  offline: (io, verb, input, log) => {
    // The render handlers load the icon catalogues and the PNG renderer: only when a render runs.
    if (verb.id === 'graph.render')
      return import('./commands/render').then(({ renderGraph }) =>
        renderGraph(
          io,
          inputReader(io),
          input as { file: string; png?: string; svg?: string },
          log,
        ),
      );
    // `link from-code --dry-run` only reads and draws: no host (infrastructure-import.md "The CLI").
    if (verb.id === 'link.from-code' && input.dryRun && !input.update)
      return import('./commands/from-code').then(({ linkFromCode }) =>
        linkFromCode(io, null, input as FromCodeInput, log),
      );
    // `link review` reads git and the mirror files only (repository-link.md "Pull request review").
    if (verb.id === 'link.review')
      return import('./commands/review').then(({ linkReview }) =>
        linkReview(io, input as ReviewInput),
      );
    if (verb.id === 'graph.lint') {
      const file = input.file as string;
      return inputReader(io)(file).then((text) =>
        graphLint(text, file === '-' ? 'stdin' : file, input.compare as string | undefined, log),
      );
    }
    return null;
  },
  readCopies: fileReadCopies,
  // A link's host is checked against the profile's before any request (repository-link blueprint RL5).
  prepare: async (io, verb, input, profile, config) =>
    LINKED_VERBS.includes(verb.id)
      ? linksFor(io, Boolean(input.all), profile, config, verb.id.replace('.', ' '))
      : [],
  commands: {
    'tab.render': async ({ io, ctx }, input) => {
      const { renderTab } = await import('./commands/render');
      return renderTab(
        io,
        ctx,
        input as { doc: string; tab?: string; png?: string; svg?: string; mermaid?: string },
      );
    },
    export: ({ io, ctx, profile }, input) => exportAll(io, ctx, profile.host, input as ExportInput),
    pull: ({ io, ctx }, input) => pullDocument(io, ctx, input as PullInput),
    push: ({ io, ctx, profile }, input) => pushFile(io, ctx, profile.host, input as PushInput),
    wait: ({ io, ctx, apiBase }, input) => waitFor(io, ctx, apiBase, input as WaitInput),
    watch: ({ io, ctx, apiBase, json }, input) =>
      watch(io, ctx, apiBase, input as WatchInput, json),
    'link.init': ({ io, ctx }, input) => linkInit(io, ctx, input),
    'link.from-code': async ({ io, ctx, log }, input) => {
      const { linkFromCode } = await import('./commands/from-code');
      return linkFromCode(io, ctx, input, log);
    },
    'link.status': ({ io, ctx, prepared }, input) =>
      linkStatus(io, ctx, prepared, Boolean(input.all)),
    'link.ls': ({ io, ctx, prepared }, input) => linkLs(io, ctx, prepared, input.limit as number),
    sync: ({ io, ctx, apiBase, prepared }, input) => syncLinks(io, ctx, apiBase, prepared, input),
  },
});
