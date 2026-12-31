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
import { appGuidePage } from '@liveworkspace/cli-kit/suite';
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
const { resourceRows, resourceHelp, verbHelp } = createHelp({
  cli: PRODUCT.name,
  resources: RESOURCES,
  verbsOf,
});

export const topHelp = (): string =>
  [
    'livepeople: private notes on the people you work with.',
    'Usage: livepeople <resource> <verb> [args] [flags]',
    '',
    ...resourceRows(),
    `  ${TOP_LEVEL.join(', ')}`,
    '',
    '<person>: a name, the start of an id, or a link.',
    'stdout is data, hints stderr; --json (=a,b picks fields), -q ids only.',
    'Exit 0 done, 1 refused, 2 usage, 3 not found, 4 auth, 5 conflict, 6 rate limit, 7 network.',
    '',
    'Start',
    '  livepeople person view "Priya Nair" --limit 3   their file',
    '  livepeople action ls --overdue                 what is late, across everyone',
    '  livepeople guide catchup                       get ready, write it down, follow up',
    '',
    'Sign in: auth login, or LIVEWORKSPACE_TOKEN. Never prompts.',
    'More: livepeople <resource> --help, livepeople guide <topic>',
    `Guide: ${appGuidePage('livepeople')}`,
    '',
  ].join('\n');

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
