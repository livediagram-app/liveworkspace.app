import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  COMMAND_ALIASES,
  defineVerb,
  EXPORT_FORMATS,
  RESOURCES,
  TOP_LEVEL,
  VERBS,
} from '@livesites/agent-verbs';
import { estimateTokens } from '@livesites/design-views';
import { itemAsDesign } from '@livesites/agent-verbs/site-words';
import {
  HELP_RESOURCE_MAX_TOKENS,
  HELP_TOP_MAX_TOKENS,
  HELP_VERB_MAX_TOKENS,
  resourceHelp,
  topHelp,
  verbHelp,
} from './help';

describe('help', () => {
  it('keeps the top level within its budget and names every resource', () => {
    const text = topHelp();
    expect(estimateTokens(text)).toBeLessThanOrEqual(HELP_TOP_MAX_TOKENS);
    const named = (word: string) => new RegExp(`(^|[ ,])${word}([ ,(]|$)`, 'm').test(text);
    for (const word of [
      ...RESOURCES.map((r) => r.name),
      ...TOP_LEVEL,
      ...Object.keys(COMMAND_ALIASES),
    ])
      expect(named(word), word).toBe(true);
    expect(text).toMatch(/^ {2}site +ls, view, create/m);
    expect(text).toMatch(
      /\n {2}presence +set, clear\n {2}wait, watch +block until, or stream, comments and changes\n/,
    );
  });

  it('keeps every resource and every verb within its budget', () => {
    for (const r of RESOURCES)
      expect(estimateTokens(resourceHelp(r.name))).toBeLessThanOrEqual(HELP_RESOURCE_MAX_TOKENS);
    for (const v of VERBS)
      expect(estimateTokens(verbHelp(v))).toBeLessThanOrEqual(HELP_VERB_MAX_TOKENS);
  });

  it("shows a verb's usage, flags, examples and what it prints", () => {
    const view = verbHelp(VERBS.find((v) => v.id === 'tab.view')!);
    expect(view).toContain('Usage: livesites tab view <site> [flags]');
    expect(view).toMatch(/^ {2}--budget <n> +Fit the view to about this many tokens/m);
    expect(view).toMatch(/^ {2}--coarse +layout: rows instead of geometry/m);
    expect(view).toContain('  --view <outline|graph|layout|comments|show|find|pages>');
    expect(view).toContain('Prints: the view as the api serves it');
    expect(verbHelp(VERBS.find((v) => v.id === 'guide')!)).toContain(
      'Usage: livesites guide [topic]',
    );
    expect(verbHelp(VERBS.find((v) => v.id === 'skill.print')!)).toContain(
      'Usage: livesites skill print\n',
    );
  });
});

describe('verb help without a CLI projection', () => {
  it('shows the flags and no examples', () => {
    const bare = defineVerb({
      id: 'probe.bare',
      summary: 's',
      description: 'Does a thing.',
      behaviour: 'read',
      input: z.object({ name: z.string() }),
      output: z.object({}),
    });
    expect(verbHelp(bare)).toBe(
      'Does a thing.\n\nUsage: livesites probe bare [flags]\n\nFlags\n  --name <text>  \n',
    );
  });
});

describe('help for writes', () => {
  it('shows a rest positional, a short flag, and the edit alias', () => {
    expect(verbHelp(VERBS.find((v) => v.id === 'element.set')!)).toContain(
      'Usage: livesites element set <site> <words…> [flags]',
    );
    expect(verbHelp(VERBS.find((v) => v.id === 'changeset.apply')!)).toContain(
      '  -f, --file <text>  The file to send, or - for stdin',
    );
    expect(topHelp()).toMatch(/\n {2}changeset +apply \(edit\), ls, show, revert\n/);
  });
});

describe('export help', () => {
  it('offers only the formats export accepts', () => {
    const help = verbHelp(VERBS.find((v) => v.id === 'export')!);
    expect(help).not.toMatch(/\.md\b|svg,md/);
    for (const format of EXPORT_FORMATS) expect(help).toContain(format);
    const example = /export .*--format ([a-z,]+)/.exec(help)![1]!;
    for (const format of example.split(',')) expect(EXPORT_FORMATS).toContain(format);
  });

  // docs/specs/015-api/cli.md "Principles": "Its words are a site's".
  it('says site in every level of help', () => {
    const texts = [
      topHelp(),
      ...RESOURCES.map((r) => resourceHelp(r.name)),
      ...VERBS.map((v) => verbHelp(v)),
    ];
    expect(texts.flatMap(itemAsDesign)).toEqual([]);
    expect(topHelp()).not.toMatch(/<doc>/);
    expect(verbHelp(VERBS.find((v) => v.id === 'site.view')!)).toContain(
      'Usage: livesites site view <site>',
    );
  });
});
