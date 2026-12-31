// Every command the CLI has, and the words they are grouped under.
import { z } from 'zod';
import { defineVerb, type Verb } from '@liveworkspace/agent-verbs/define';
import { createArchiveVerbs } from '@liveworkspace/agent-verbs/verbs/archive';
import { createFolderVerbs } from '@liveworkspace/agent-verbs/verbs/folder';
import { createLocalVerbs } from '@liveworkspace/agent-verbs/verbs/local';
import { createRuleVerbs } from '@liveworkspace/agent-verbs/verbs/rule';
import { GUIDE_TOPIC_NAMES } from './guides';
import { OPS } from './ops';
import { AGENT_PRODUCT, readLibraries, resolvePerson, searchPeople } from './product';
import { RULE_PRODUCT, ruleRun } from './tools';

const { archive, unarchive } = createArchiveVerbs({
  product: AGENT_PRODUCT,
  arg: 'person',
  resolveFile: resolvePerson,
  searchFiles: searchPeople,
  readLibraries,
});
const { folderLs, folderCreate } = createFolderVerbs({
  product: AGENT_PRODUCT,
  readLibraries,
  workbench: false,
});

export const exportPeople = defineVerb({
  id: 'export',
  summary: 'One person or everyone to files, to keep or to read',
  description:
    'Writes each person’s whole file, private notes included: a .livepeople file livepeople opens again, or their timeline as Markdown.',
  behaviour: 'read',
  local: true,
  files: true,
  input: z.object({
    person: z.string().optional().describe('A name, the start of an id, or a link'),
    all: z.boolean().optional().describe('Everyone you can open'),
    to: z.string().describe('The folder to write in'),
    format: z.enum(['livepeople', 'md']).optional().describe('livepeople if left out'),
  }),
  output: z.object({ paths: z.array(z.string()) }),
  text: ({ paths }) => paths,
  quiet: ({ paths }) => paths,
  cli: {
    positionals: ['person'],
    examples: [
      'livepeople export "Priya Nair" --to backup',
      'livepeople export --all --to backup --format md',
    ],
    prints: 'the path of each file written',
  },
});

export const VERBS: readonly Verb[] = [
  ...OPS.map(({ verb }) => verb),
  archive,
  unarchive,
  ...createRuleVerbs({
    rules: RULE_PRODUCT,
    run: ruleRun,
    arg: 'person',
    resolveFile: resolvePerson,
  }),
  folderLs,
  folderCreate,
  exportPeople,
  ...createLocalVerbs({
    product: AGENT_PRODUCT,
    guides: { names: GUIDE_TOPIC_NAMES, summary: 'How-tos: catchup, change, review, rules' },
  }),
];

export const RESOURCES = [
  { name: 'person', summary: 'People: find, read, add, describe, style and put away' },
  { name: 'record', summary: 'Catchups, performance entries, meetings and comments' },
  { name: 'action', summary: 'What was agreed: list it across people, tick it' },
  { name: 'reminder', summary: 'What to bring up in the next catchup' },
  { name: 'review', summary: 'Performance reviews' },
  { name: 'summary', summary: 'What a catchup’s summary email would say' },
  { name: 'file', summary: 'Files from other apps on a person’s Dashboard' },
  { name: 'starter', summary: 'What a new person can start with' },
  { name: 'rule', summary: 'Automations rules: list, change, test and run them' },
  { name: 'folder', summary: 'Folders: their paths and ids, and a new one' },
  { name: 'skill', summary: 'The agent skill file' },
  { name: 'auth', summary: 'Credentials' },
  { name: 'telemetry', summary: 'The usage count: on or off' },
] as const;
export const TOP_LEVEL = ['export', 'guide', 'api'] as const;

export const verbById = (id: string): Verb | undefined => VERBS.find((verb) => verb.id === id);
export const verbsOf = (resource: string): Verb[] =>
  VERBS.filter((verb) => verb.id.startsWith(`${resource}.`));
/** What `Cli·Used` counts: every command that reaches a host, but not turning the count on or off. */
export const countedVerbs = (): Verb[] =>
  VERBS.filter((verb) => !verb.offline && !verb.id.startsWith('telemetry.'));
