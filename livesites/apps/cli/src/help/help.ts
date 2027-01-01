// The three help levels (docs/specs/015-api/cli.md "Help"): top, resource and verb, from the catalogue, each
// within its token budget. @liveworkspace/cli-kit lays them out; the top level's words are this CLI's own.

import { RESOURCES, verbsOf } from '@livesites/agent-verbs';
import { createHelp } from '@liveworkspace/cli-kit/app/help';
import { PRODUCT } from '../product';

export const HELP_TOP_MAX_TOKENS = 520;
export const HELP_RESOURCE_MAX_TOKENS = 250;
export const HELP_VERB_MAX_TOKENS = 400;

export const { topHelp, resourceHelp, verbHelp } = createHelp({
  cli: PRODUCT.name,
  resources: RESOURCES,
  verbsOf,
  aliases: {},
  top: {
    intro: [
      'livesites: read, build, edit and discuss sites: their pages at Desktop, Tablet and Phone.',
      'Usage: livesites <resource> <verb> [args] [flags]',
    ],
    grouped: [
      {
        words: ['wait', 'watch'],
        after: 'presence',
        summary: 'block until, or stream, comments and changes',
      },
      {
        words: ['pull', 'export'],
        after: 'presence',
        summary: 'one site to a file; every site to files',
      },
    ],
    namedOnly: ['rule', 'template', 'icon', 'image', 'guide', 'skill', 'api', 'auth', 'telemetry'],
    alsoNamed: [],
    reference:
      '<site> is a name, id prefix or link; --tab a tab name or id prefix (first by default).',
    start: [
      'livesites site ls bakery           find a site',
      'livesites site outline "Bakery"    its pages, sections and theme, each with its id',
      'livesites guide edit               change its pages and sections with site change',
    ],
  },
});
