// The three help levels (docs/specs/015-api/cli.md "Help"): top, resource and verb, from the catalogue, each
// within its token budget. @liveworkspace/cli-kit lays them out; the top level's words are this CLI's own.

import { COMMAND_ALIASES, RESOURCES, verbsOf } from '@liveplanner/agent-verbs';
import { createHelp } from '@liveworkspace/cli-kit/app/help';
import { PRODUCT } from '../product';

export const HELP_TOP_MAX_TOKENS = 530;
export const HELP_RESOURCE_MAX_TOKENS = 250;
export const HELP_VERB_MAX_TOKENS = 400;

export const { topHelp, resourceHelp, verbHelp } = createHelp({
  cli: PRODUCT.name,
  resources: RESOURCES,
  verbsOf,
  aliases: COMMAND_ALIASES,
  top: {
    intro: [
      'liveplanner: read, build, edit and discuss plans.',
      'Usage: liveplanner <resource> <verb> [args] [flags]',
    ],
    grouped: [
      {
        words: ['wait', 'watch'],
        after: 'presence',
        summary: 'block until, or stream, comments and changes',
      },
      {
        words: ['pull', 'push'],
        after: 'workbench',
        summary: 'one plan to a file and back; export --all',
      },
    ],
    namedOnly: [
      'board',
      'sheet',
      'form',
      'type',
      'template',
      'schema',
      'guide',
      'skill',
      'api',
      'auth',
      'telemetry',
    ],
    alsoNamed: [],
    reference:
      '<project> is a name, id prefix or link; --tab a tab name or id prefix (first by default).',
    start: [
      'liveplanner project ls sprint       find a plan',
      'liveplanner item ls "Sprint 14"     its boards and cards',
      'liveplanner tab view "Sprint 14"    its first tab, as an outline',
      'liveplanner guide edit              change a tab with edit operations',
    ],
  },
});
