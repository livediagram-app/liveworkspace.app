// The livepeople command, from argv to an exit code: @liveworkspace/cli-kit's run, over the commands
// @livepeople/agent-verbs defines.
import {
  GUIDE_TOPIC_NAMES,
  GUIDE_TOPICS,
  ownRefusalOf,
  renderSkill,
  RESOURCES,
  SKILL_DIRECTORIES,
  SKILL_NAME,
  TOP_LEVEL,
  verbById,
  verbsOf,
} from '@livepeople/agent-verbs';
import { PERSON_FORMAT } from '@livepeople/api-schema';
import type { Verb } from '@liveworkspace/agent-verbs/define';
import { createHelp } from '@liveworkspace/cli-kit/app/help';
import { createRoute } from '@liveworkspace/cli-kit/app/route';
import { createRun } from '@liveworkspace/cli-kit/app/run';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { suiteProduct } from '@liveworkspace/cli-kit/product';
import { exportFiles, type ExportInput } from './export';
import { inCliWords } from './words';

export const PRODUCT = suiteProduct('livepeople', 'LIVEPEOPLE');

export const route = createRoute<Verb>(PRODUCT, {
  COMMAND_ALIASES: {},
  RESOURCE_ALIASES: {},
  RESOURCES,
  TOP_LEVEL,
  verbById,
  verbsOf,
});
export const { topHelp, resourceHelp, verbHelp } = createHelp<Verb>({
  cli: PRODUCT.name,
  resources: RESOURCES,
  verbsOf,
  aliases: {},
  top: {
    intro: [
      'livepeople: private notes on the people you work with.',
      'Usage: livepeople <resource> <verb> [args] [flags]',
    ],
    grouped: [],
    namedOnly: TOP_LEVEL,
    alsoNamed: [],
    reference: '<person>: a name, the start of an id, or a link.',
    start: [
      'livepeople person view "Priya Nair" --limit 3   their file',
      'livepeople action ls --overdue                 what is late, across everyone',
      'livepeople guide catchup                       get ready, write it down, follow up',
    ],
  },
});

export const run = createRun<CliIo, never>({
  product: PRODUCT,
  items: {
    collection: 'persons',
    words: 'people',
    formatKey: 'personFormat',
    format: PERSON_FORMAT,
  },
  route,
  // A tool's description names other tools: said here as the commands they are.
  help: { topHelp, resourceHelp, verbHelp: (verb: Verb) => inCliWords(verbHelp(verb)) },
  guides: { names: GUIDE_TOPIC_NAMES, topics: GUIDE_TOPICS },
  skill: { name: SKILL_NAME, directories: SKILL_DIRECTORIES, render: renderSkill },
  words: inCliWords,
  refusal: (error) => ownRefusalOf(error)?.message ?? null,
  pullFile: async () => null,
  readCopies: () => null,
  prepare: async () => null,
  commands: {
    export: ({ io, ctx }, input) => exportFiles(io, ctx, input as ExportInput),
  },
});
