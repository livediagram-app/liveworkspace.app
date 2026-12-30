// The three help levels (docs/specs/015-api/cli.md "Help"): top, resource and verb, from the catalogue, each
// within its token budget.

import { appGuidePage } from '@liveworkspace/cli-kit/suite';
import { RESOURCES, verbsOf, type Verb } from '@livesites/agent-verbs';
import { fieldsOf, flagOf, keyOf, restName } from '@liveworkspace/cli-kit/fields';

export const HELP_TOP_MAX_TOKENS = 520;
export const HELP_RESOURCE_MAX_TOKENS = 250;
export const HELP_VERB_MAX_TOKENS = 400;

const verbWord = (v: Verb) => v.id.slice(v.id.indexOf('.') + 1);

// The rows the top level groups (blueprint "Help", final copy, CLI82): top-level verbs that belong together share a
// line after the resource row they follow, and the commands a first read needs least are only named, on one line.
const GROUPED_ROWS = [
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
] as const;
const NAMED_ONLY = [
  'rule',
  'template',
  'icon',
  'image',
  'guide',
  'skill',
  'api',
  'auth',
  'telemetry',
] as const;

const isNamedOnly = (word: string) => NAMED_ONLY.some((n) => n === word);

export function topHelp(): string {
  const label = (r: (typeof RESOURCES)[number]) => `${r.name}${r.alias ? ` (${r.alias})` : ''}`;
  const rows = RESOURCES.filter((r) => !isNamedOnly(r.name));
  const groupLabel = (g: (typeof GROUPED_ROWS)[number]) => g.words.join(', ');
  const width = Math.max(
    ...rows.map((r) => label(r).length),
    ...GROUPED_ROWS.map((g) => groupLabel(g).length),
  );
  const pad = (s: string) => s.padEnd(width + 2);
  return [
    'livesites: read, build, edit and discuss sites: their pages at Desktop, Tablet and Phone.',
    'Usage: livesites <resource> <verb> [args] [flags]',
    '',
    ...rows.flatMap((r) => [
      `  ${pad(label(r))}${verbsOf(r.name).map(verbWord).join(', ')}`,
      ...GROUPED_ROWS.filter((g) => g.after === r.name).map(
        (g) => `  ${pad(groupLabel(g))}${g.summary}`,
      ),
    ]),
    `  ${NAMED_ONLY.join(', ')}`,
    '',
    '<site> is a name, id prefix or link; --tab a tab name or id prefix (first by default).',
    'stdout is data, hints stderr; --json (=a,b picks fields), -q refs only.',
    'Exit 0 done, 1 refused, 2 usage, 3 not found, 4 auth, 5 conflict, 6 rate limit, 7 network.',
    '',
    'Start',
    '  livesites site ls bakery           find a site',
    '  livesites site outline "Bakery"    its pages, sections and theme, each with its id',
    '  livesites guide edit               change its pages and sections with site change',
    '',
    'Sign in: auth login, or LIVEWORKSPACE_TOKEN. Never prompts.',
    'More: livesites <resource> --help, livesites guide <topic>',
    `Guide: ${appGuidePage('livesites')}`,
    '',
  ].join('\n');
}

export function resourceHelp(resource: string): string {
  const entry = RESOURCES.find((r) => r.name === resource)!;
  const verbs = verbsOf(resource);
  const width = Math.max(...verbs.map((v) => verbWord(v).length));
  return [
    `livesites ${resource}: ${entry.summary}`,
    '',
    ...verbs.map((v) => `  ${verbWord(v).padEnd(width + 2)}${v.summary}`),
    '',
    `More: livesites ${resource} <verb> --help`,
    '',
  ].join('\n');
}

// A flag name longer than this (an enum's every value) keeps its description beside it, out of the column.
const FLAG_COLUMN_MAX = 28;

export function verbHelp(verb: Verb): string {
  const command = verb.id.includes('.') ? verb.id.replace('.', ' ') : verb.id;
  const positionals = verb.cli?.positionals ?? [];
  const keys = positionals.map(keyOf);
  const fields = fieldsOf(verb.input);
  const shown = (p: string) => {
    const key = keyOf(p);
    if (restName(p)) return `<${key}…>`;
    return fields.find((f) => f.key === key)?.required ? `<${key}>` : `[${key}]`;
  };
  const usage = [
    `livesites ${command}`,
    ...positionals.map(shown),
    ...(fields.some((f) => !keys.includes(f.key)) ? ['[flags]'] : []),
  ].join(' ');
  const named = fields
    .filter((f) => !keys.includes(f.key))
    .map((f) => {
      const short = verb.cli?.flags?.[f.key]?.short;
      const name = `${short ? `-${short}, ` : ''}${flagOf(f.key)}${f.kind === 'boolean' ? '' : ` <${f.values ? f.values.join('|') : f.kind === 'number' ? 'n' : 'text'}>`}`;
      return { name, description: f.description };
    });
  // The descriptions in one column, past the longest name that is not a long list of values.
  const column = Math.max(
    0,
    ...named.map((f) => f.name.length).filter((n) => n <= FLAG_COLUMN_MAX),
  );
  const flags = named.map(({ name, description }) => `  ${name.padEnd(column)}  ${description}`);
  return [
    verb.description,
    '',
    `Usage: ${usage}`,
    ...(flags.length ? ['', 'Flags', ...flags] : []),
    ...(verb.cli
      ? [
          '',
          'Examples',
          ...verb.cli.examples.map((e) => `  ${e}`),
          '',
          `Prints: ${verb.cli.prints}`,
        ]
      : []),
    '',
  ].join('\n');
}
