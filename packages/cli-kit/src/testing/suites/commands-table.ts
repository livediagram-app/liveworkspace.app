// Every product's command table against its verbs, run by its dispatch/commands-table.test.ts.
import { describe, expect, it } from 'vitest';
import type { Routed } from '../../app/route';
import type { AnyVerb } from '../../app/verb';
import { fieldsOf, flagOf } from '../../fields';
import { GLOBAL_FLAGS } from '../../globals';

export function describeCommandsTable(f: {
  /** `dispatch/route`. */
  route: (words: readonly string[]) => Routed<AnyVerb>;
  /** The text of the product's docs/specs/015-api/cli.md: its test reads it, so a change to the spec alone runs it. */
  spec: string;
  /** Whether its table also names a switch turned off, `--no-<flag>`. */
  negated?: boolean;
}): void {
  const { route } = f;
  // The spec's command table (docs/specs/015-api/cli.md "Commands", blueprint "Testing"): every command it lists
  // routes to a verb, and every flag it names belongs to one of its row's commands.

  const { spec } = f;
  const table = spec.slice(spec.indexOf('## Commands'), spec.indexOf('**Addressing.**'));

  // Each backticked command in a row's first cell, with `a|b` alternatives expanded: the words, then the flags.
  function commands(): { words: string[]; flags: string[]; source: string }[] {
    const rows = table.split('\n').filter((l) => l.startsWith('| `'));
    return rows.flatMap((row) => {
      const cell = row.split(/(?<!\\)\|/)[1]!;
      return [...cell.matchAll(/`([^`]+)`/g)].flatMap(([, text]) => {
        const source = text!.replace(/\\\|/g, '|');
        const tokens = source.split(' ');
        const words: string[][] = [];
        for (const token of tokens) {
          // A command word may hold hyphens; a flag starts with them.
          if (!/^[a-z]+(-[a-z]+)*(\|[a-z]+(-[a-z]+)*)*$/.test(token)) break;
          words.push(token.split('|'));
        }
        const flags = [...source.matchAll(/--([a-z-]+)/g)].map((m) => `--${m[1]}`);
        const expand = (rest: string[][]): string[][] =>
          rest.length === 0
            ? [[]]
            : rest[0]!.flatMap((w) => expand(rest.slice(1)).map((tail) => [w, ...tail]));
        return expand(words).map((w) => ({ words: w, flags, source }));
      });
    });
  }

  // A switch also takes its `--no-` form (`--no-mark-used`).
  const flagsOf = (verb: AnyVerb) => {
    const renamed = verb.cli?.flags ?? {};
    return new Set(
      fieldsOf(verb.input).flatMap((field) => {
        const flag = renamed[field.key]?.name ? `--${renamed[field.key]!.name}` : flagOf(field.key);
        return f.negated && field.kind === 'boolean' ? [flag, `--no-${flag.slice(2)}`] : [flag];
      }),
    );
  };

  describe('the spec’s command table', () => {
    const all = commands();

    it('is read: every row has at least one command', () => {
      expect(all.length).toBeGreaterThan(40);
    });

    it('routes every command to a verb, and each flag a row names to one of its commands', () => {
      const problems: string[] = [];
      const flagsBySource = new Map<string, Set<string>>();
      for (const { words, source } of all) {
        const routed = route(words);
        if (routed.kind !== 'verb') {
          problems.push(`${words.join(' ')} (from \`${source}\`) is no command`);
          continue;
        }
        const known = flagsBySource.get(source) ?? new Set<string>();
        for (const flag of flagsOf(routed.verb)) known.add(flag);
        flagsBySource.set(source, known);
      }
      // `presence set|clear ... --status`: a flag belongs to at least one of its row's commands, or to every command.
      for (const { flags, source } of all)
        for (const flag of flags)
          if (!GLOBAL_FLAGS.includes(flag) && !flagsBySource.get(source)?.has(flag))
            problems.push(`no command of \`${source}\` takes ${flag}`);
      expect([...new Set(problems)]).toEqual([]);
    });
  });
}
