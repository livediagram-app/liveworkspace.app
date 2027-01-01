// The three help levels (docs/specs/015-api/cli.md "Help"): top, resource and verb, from the catalogue, each
// within its token budget. @liveworkspace/cli-kit lays them out; the top level's words are this CLI's own.

import { COMMAND_ALIASES, RESOURCES, verbsOf } from '@livediagram/agent-verbs';
import { createHelp } from '@liveworkspace/cli-kit/app/help';
import { PRODUCT } from '../product';

export const HELP_TOP_MAX_TOKENS = 540;
export const HELP_RESOURCE_MAX_TOKENS = 250;
export const HELP_VERB_MAX_TOKENS = 400;

export const { topHelp, resourceHelp, verbHelp } = createHelp({
  cli: PRODUCT.name,
  resources: RESOURCES,
  verbsOf,
  aliases: COMMAND_ALIASES,
  top: {
    intro: [
      'livediagram: read, build, edit and discuss canvases.',
      'Usage: livediagram <resource> <verb> [args] [flags]',
    ],
    grouped: [
      {
        words: ['wait', 'watch'],
        after: 'presence',
        summary: 'block until, or stream, comments and changes',
      },
      {
        words: ['pull', 'push'],
        after: 'graph',
        summary: 'one document to a file and back; export --all',
      },
      {
        words: ['sync'],
        after: 'link',
        summary: "mirror a link's documents into the repo",
      },
    ],
    namedOnly: [
      'rule',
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
      'livediagram document ls auth        find a document',
      'livediagram tab view "Auth flow"    its first tab, as an outline',
      'livediagram tab lint "Auth flow"    what is wrong with how it is drawn',
      'livediagram guide edit              change a tab with edit operations',
    ],
  },
});
