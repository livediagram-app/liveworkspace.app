// The three help levels (docs/specs/015-api/cli.md "Help"): top, resource and verb, from the catalogue, each
// within its token budget. @liveworkspace/cli-kit lays them out; the top level's words are this CLI's own.

import { COMMAND_ALIASES, RESOURCES, verbsOf } from '@livedocuments/agent-verbs';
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
      'livedocuments: read, build, edit and discuss documents.',
      'Usage: livedocuments <resource> <verb> [args] [flags]',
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
        summary: 'one document to a file and back; export --all',
      },
    ],
    namedOnly: [
      'rule',
      'page',
      'article',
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
      'livedocuments document ls launch        find a document',
      'livedocuments tab view "Launch deck"    its first tab, as an outline',
      'livedocuments tab lint "Launch deck"    what is wrong with how it is drawn',
      'livedocuments guide edit                change a tab with edit operations',
    ],
  },
});
