// The three help levels (docs/specs/015-api/cli.md "Help"): top, resource and verb, from the catalogue, each
// within its token budget. @liveworkspace/cli-kit lays them out; the top level's words are this CLI's own.

import { COMMAND_ALIASES, RESOURCES, verbsOf } from '@liveknowledge/agent-verbs';
import { createHelp } from '@liveworkspace/cli-kit/app/help';
import { PRODUCT } from '../product';

// 540 since approval, comments and discuss joined the top level (docs/specs/030-knowledgebase/approval.md); 560 since
// trash and restore did (the page Trash); 620 since labels and label did (knowledgebase-for-agents.md "Labels for
// agents"); 640 since courses and assign did (courses.md "Agents build, people answer").
export const HELP_TOP_MAX_TOKENS = 640;
export const HELP_RESOURCE_MAX_TOKENS = 250;
export const HELP_VERB_MAX_TOKENS = 400;

export const { topHelp, resourceHelp, verbHelp } = createHelp({
  cli: PRODUCT.name,
  resources: RESOURCES,
  verbsOf,
  aliases: COMMAND_ALIASES,
  top: {
    intro: [
      "liveknowledge: read, search and change a team's knowledgebase.",
      'Usage: liveknowledge <command> <kb> [args], or liveknowledge <resource> <verb> [args] [flags]',
      '',
      '  context, pages, search, read    read a knowledgebase',
      '  new, suggest, write, move, gap  change its pages; report a gap',
      '  trash, restore                  the page Trash: move a page in, bring one back',
      '  labels, label                   list or change labels; label a page',
      '  courses, assign                 list courses; choose who one is for',
      '  approval, comments, discuss     ask for approval; comment',
      '  import, export                  a Markdown folder in or out',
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
        summary: 'one knowledgebase to a file and back',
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

    // ai-editing: AI Editing, set only when the person asks (verbs/ai-editing.ts).
    alsoNamed: ['ai-editing'],
    reference: '<kb>, <doc>: a name, id prefix or link. A page: its id or title.',
    start: [
      'liveknowledge context Handbook          the pages to read first, your scopes',
      'liveknowledge search Handbook deploys   passages, each with its trust',
      'liveknowledge guide knowledgebase       how to read, suggest and write',
    ],
  },
});
