// The three help levels over a catalogue of cli-kit's own: what each product's help/help.test.ts reads in its words.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createHelp } from './help';
import type { AnyVerb } from './verb';

const verb = (id: string, more: Partial<AnyVerb> = {}): AnyVerb => ({
  id,
  summary: `${id} summary`,
  description: `${id} described.`,
  behaviour: 'read',
  input: z.object({}),
  output: z.unknown(),
  ...more,
});

const LS = verb('item.ls');
const EDIT = verb('item.apply', {
  input: z.object({
    item: z.string(),
    name: z.string().optional(),
    words: z.array(z.string()).optional(),
    limit: z.number().optional().describe('How many'),
    all: z.boolean().optional().describe('Every one'),
    sort: z.enum(['the-newest-first', 'the-oldest-first']).optional().describe('In what order'),
    to: z.string().optional().describe('Where'),
  }),
  cli: {
    positionals: ['item', 'name', '...words'],
    flags: { limit: { short: 'n' } },
    examples: ['livetest item apply a', 'livetest item apply b'],
    prints: 'the item',
  },
});
const GUIDE = verb('guide');
const byResource: Record<string, AnyVerb[]> = { item: [LS, EDIT], tab: [verb('tab.view')] };

const help = createHelp({
  cli: 'livetest',
  resources: [
    { name: 'item', summary: 'the items', alias: 'i' },
    { name: 'tab', summary: 'their tabs' },
    { name: 'icon', summary: 'icons' },
  ],
  verbsOf: (resource) => byResource[resource] ?? [],
  aliases: { edit: 'item.apply' },
  top: {
    intro: ['livetest: items.', 'Usage: livetest <resource> <verb>'],
    grouped: [{ words: ['wait', 'watch'], after: 'tab', summary: 'listen' }],
    namedOnly: ['icon', 'guide'],
    alsoNamed: ['extra'],
    reference: '<item> is a name.',
    start: ['livetest item ls    find one'],
  },
});

describe('help', () => {
  it('lists the resources with their verbs, the grouped rows after theirs, and the rest by name', () => {
    expect(help.topHelp().split('\n').slice(0, 9)).toEqual([
      'livetest: items.',
      'Usage: livetest <resource> <verb>',
      '',
      '  item (i)     ls, apply (edit)',
      '  tab          view',
      '  wait, watch  listen',
      '  extra, icon, guide',
      '',
      '<item> is a name.',
    ]);
    expect(help.topHelp()).toContain('\nStart\n  livetest item ls    find one\n');
  });

  it('lists a resource’s verbs in one column', () => {
    expect(help.resourceHelp('item')).toBe(
      'livetest item: the items\n\n  ls     item.ls summary\n  apply  item.apply summary\n\nMore: livetest item <verb> --help\n',
    );
  });

  it('prints a verb’s usage, its flags in one column past a long one, and its examples', () => {
    expect(help.verbHelp(EDIT).split('\n')).toEqual([
      'item.apply described.',
      '',
      'Usage: livetest item apply <item> [name] <words…> [flags]',
      '',
      'Flags',
      '  -n, --limit <n>  How many',
      '  --all            Every one',
      '  --sort <the-newest-first|the-oldest-first>  In what order',
      '  --to <text>      Where',
      '',
      'Examples',
      '  livetest item apply a',
      '  livetest item apply b',
      '',
      'Prints: the item',
      '',
    ]);
  });

  it('prints a top-level verb that takes nothing', () => {
    expect(help.verbHelp(GUIDE)).toBe('guide described.\n\nUsage: livetest guide\n');
  });
});
