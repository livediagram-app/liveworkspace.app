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
} from '@liveplanner/agent-verbs';
import { PROJECT_FORMAT } from '@liveplanner/api-schema';
import type { Tab } from '@liveplanner/project';
import { fileReadCopies } from '@liveworkspace/cli-kit/app/read-copies';
import { createRun } from '@liveworkspace/cli-kit/app/run';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { exportAll, type ExportInput } from './commands/export';
import { pullProject, type PullInput } from './commands/pull';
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
    collection: 'projects',
    words: 'plans',
    formatKey: 'projectFormat',
    format: PROJECT_FORMAT,
  },
  route,
  help: { topHelp, resourceHelp, verbHelp },
  guides: { names: GUIDE_TOPIC_NAMES, topics: GUIDE_TOPICS },
  skill: { name: SKILL_NAME, directories: SKILL_DIRECTORIES, render: renderSkill },
  pairing: { itemScope: 'project', originOf: workbenchOriginOf, nameOf: workbenchNameOf },
  words: inCliWords,
  // A pull file named as <project> is read offline (CLI70).
  pullFile: async (io, verb, input, log) => {
    const file = await pullFileOf(io, input);
    return file ? { output: pullFileView(verb, input as ViewInput, file, io.now(), log) } : null;
  },
  readCopies: fileReadCopies,
  prepare: async () => null,
  commands: {
    'tab.render': async ({ io, ctx }, input) => {
      const { renderTab } = await import('./commands/render');
      return renderTab(
        io,
        ctx,
        input as { project: string; tab?: string; png?: string; svg?: string },
      );
    },
    export: ({ io, ctx, profile }, input) => exportAll(io, ctx, profile.host, input as ExportInput),
    pull: ({ io, ctx }, input) => pullProject(io, ctx, input as PullInput),
    push: ({ io, ctx, profile }, input) => pushFile(io, ctx, profile.host, input as PushInput),
    wait: ({ io, ctx, apiBase }, input) => waitFor(io, ctx, apiBase, input as WaitInput),
    watch: ({ io, ctx, apiBase, json }, input) =>
      watch(io, ctx, apiBase, input as WatchInput, json),
  },
});
