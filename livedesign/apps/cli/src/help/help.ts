// The three help levels (docs/specs/015-api/cli.md "Help"): top, resource and verb, from the catalogue, each
// within its token budget. @liveworkspace/cli-kit lays them out; the top level's words are this CLI's own.

import { COMMAND_ALIASES, RESOURCES, verbsOf } from '@livedesign/agent-verbs';
import { createHelp } from '@liveworkspace/cli-kit/app/help';
import { PRODUCT } from '../product';

export const HELP_TOP_MAX_TOKENS = 520;
export const HELP_RESOURCE_MAX_TOKENS = 250;
export const HELP_VERB_MAX_TOKENS = 400;

export const { topHelp, resourceHelp, verbHelp } = createHelp({
  cli: PRODUCT.name,
  resources: RESOURCES,
  verbsOf,
  aliases: COMMAND_ALIASES,
  top: {
    intro: [
      'livedesign: read, build, edit and discuss designs.',
      'Usage: livedesign <resource> <verb> [args] [flags]',
    ],
    grouped: [
      {
        words: ['wait', 'watch'],
        after: 'presence',
        summary: 'block until, or stream, comments and changes',
      },
      {
        words: ['pull', 'push'],
        after: 'presence',
        summary: 'one design to a file and back; export --all',
      },
    ],
    namedOnly: [
      'rule',
      'page',
      'template',
      'icon',
      'image',
      'schema',
      'guide',
      'skill',
      'api',
      'auth',
      'telemetry',
    ],
    alsoNamed: [],
    reference:
      '<doc> is a name, id prefix or link; --tab a tab name or id prefix (first by default).',
    start: [
      'livedesign design ls logo           find a design',
      'livedesign tab view "Brand logo"    its first tab, as an outline',
      'livedesign tab lint "Brand logo"    text that does not fit where it is drawn',
      'livedesign guide edit               change a tab with edit operations',
    ],
  },
});
