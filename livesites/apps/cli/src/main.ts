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
} from '@livesites/agent-verbs';
import { SITE_FORMAT } from '@livesites/api-schema';
import { createRun } from '@liveworkspace/cli-kit/app/run';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { exportAll, type ExportInput } from './commands/export';
import { pullSite, type PullInput } from './commands/pull';
import { pullFileOf, pullFileView, type ViewInput } from './commands/pull-file-views';
import { waitFor, type WaitInput } from './commands/wait';
import { watch, type WatchInput } from './commands/watch';
import { route } from './dispatch/route';
import { resourceHelp, topHelp, verbHelp } from './help/help';
import { inCliWords } from './output/tool-names';
import { PRODUCT } from './product';

export const run = createRun<CliIo, never>({
  product: PRODUCT,
  items: {
    collection: 'sites',
    words: 'sites',
    formatKey: 'siteFormat',
    format: SITE_FORMAT,
  },
  route,
  help: { topHelp, resourceHelp, verbHelp },
  guides: { names: GUIDE_TOPIC_NAMES, topics: GUIDE_TOPICS },
  skill: { name: SKILL_NAME, directories: SKILL_DIRECTORIES, render: renderSkill },
  pairing: { itemScope: 'site', originOf: workbenchOriginOf, nameOf: workbenchNameOf },
  words: inCliWords,
  // A pull file named as <site> is read offline (CLI70).
  pullFile: async (io, verb, input, log) => {
    const file = await pullFileOf(io, input);
    return file ? { output: pullFileView(verb, input as ViewInput, file, io.now(), log) } : null;
  },
  // A site is changed by site changes, never against a read.
  readCopies: () => null,
  prepare: async () => null,
  commands: {
    'tab.render': async ({ io, ctx }, input) => {
      const { renderTab } = await import('./commands/render');
      return renderTab(
        io,
        ctx,
        input as { site: string; tab?: string; page?: string; png?: string; svg?: string },
      );
    },
    export: ({ io, ctx, profile }, input) => exportAll(io, ctx, profile.host, input as ExportInput),
    pull: ({ io, ctx }, input) => pullSite(io, ctx, input as PullInput),
    wait: ({ io, ctx, apiBase }, input) => waitFor(io, ctx, apiBase, input as WaitInput),
    watch: ({ io, ctx, apiBase, json }, input) =>
      watch(io, ctx, apiBase, input as WatchInput, json),
  },
});
