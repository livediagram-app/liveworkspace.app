import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Every help page's address ends in `/` (liveworkspace/docs/specs/017-help/help-centre.md "The trailing slash"). The
// help Worker sends a slashless one on with a 308, but a link the code builds should never need the hop: Settings ›
// Browser Extension's Add to Chrome went to a 404 before the Worker learned it (Work Tracker 1614). This fails a help
// link written in the code without its slash: a quoted `/help/<path>` (after a quote, an origin's `}` or `.app`, or a
// local port) that ends at the quote, a query or a fragment.
//
// Read with `git grep`, so only tracked source is read, in one fast pass. Left out: tests and test kits (they ask
// for slashless paths on purpose), comments, and the telemetry dashboards' recorded page paths (data, not links).
// Articles (.mdx) link relatively and are checked by lib/testing/article-links.

const REPO = fileURLToPath(new URL('../../../../../', import.meta.url));

/** A quoted help path without its trailing slash: written as a POSIX ERE, so `git grep -E` and JS read it alike. */
const SLASHLESS_HELP_LINK_ERE =
  '([\'"`]|[}]|[.]app|localhost:[0-9]+)/help/[a-z0-9-]+(/[a-z0-9-]+)*[\'"`?#]';
const SLASHLESS_HELP_LINK = new RegExp(SLASHLESS_HELP_LINK_ERE);

const SOURCE = ['*.ts', '*.tsx', '*.js', '*.mjs'].flatMap((ext) => [
  `:(glob)packages/**/${ext}`,
  `:(glob)*/apps/**/${ext}`,
]);
const LEFT_OUT = [
  ':(exclude,glob)**/*.test.*',
  ':(exclude,glob)**/test/**',
  ':(exclude,glob)**/tests/**',
  ':(exclude,glob)**/testing/**',
  ':(exclude,glob)**/*-testing*.ts',
  ':(exclude,glob)**/telemetry/**',
];

/** `file:line:text` → whether the line is a comment (`//`, ` * `, `/*`). */
const isComment = (text: string) => /^\s*(?:\/\/|\/?\*)/.test(text);

function slashlessHelpLinks(): string[] {
  let out: string;
  try {
    out = execFileSync(
      'git',
      ['grep', '-n', '-E', SLASHLESS_HELP_LINK_ERE, '--', ...SOURCE, ...LEFT_OUT],
      { cwd: REPO, encoding: 'utf8' },
    );
  } catch (error) {
    // git grep exits 1 when nothing matches.
    if ((error as { status?: number }).status === 1) return [];
    throw error;
  }
  return out
    .split('\n')
    .filter(Boolean)
    .filter((line) => !isComment(line.replace(/^[^:]+:\d+:/, '')));
}

describe('help links in the code', () => {
  it('catches a help link without its trailing slash, and lets the slashed one by', () => {
    for (const bad of [
      "const a = '/help/supported-devices/browser-extension';",
      'href={`${origin}/help/tabs/using-tabs`}',
      "'https://www.liveworkspace.app/help/account-and-data/connect-ai-mcp'",
      "'/help/tabs/using-tabs#more'",
      "'/help/tabs?q=x'",
      '"http://localhost:3000/help/tabs"',
    ])
      expect(SLASHLESS_HELP_LINK.test(bad), bad).toBe(true);
    for (const good of [
      "const a = '/help/supported-devices/browser-extension/';",
      'href={`${origin}/help/tabs/using-tabs/`}',
      "'/help/tabs/using-tabs/#more'",
      "'/help'",
      "import { help } from './help/help';",
    ])
      expect(SLASHLESS_HELP_LINK.test(good), good).toBe(false);
    expect(isComment(" * '/help/canvas' -> 'Help'.")).toBe(true);
    expect(isComment("  const a = '/help/x'; // note")).toBe(false);
  });

  it('writes every help link with its trailing slash', () => {
    expect(slashlessHelpLinks()).toEqual([]);
  });
});
