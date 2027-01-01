import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as livedesign from '@livedesign/agent-verbs';
import * as livediagram from '@livediagram/agent-verbs';
import * as livedocuments from '@livedocuments/agent-verbs';
import * as liveknowledge from '@liveknowledge/agent-verbs';
import * as livemanage from '@livemanage/agent-verbs';
import * as liveplanner from '@liveplanner/agent-verbs';
import * as livesites from '@livesites/agent-verbs';
import { isAppId } from '@liveworkspace/help-registry';
import { scopeWords } from '../testing/scoped-articles';

// The help centre is the CLI's one manual (liveworkspace/docs/specs/023-cli/cli.md): every command each app's CLI has
// is named on a developer CLI page that app's readers see. The source of truth is each app's verb catalogue
// (`VERBS` in <app>/packages/agent-verbs/src/catalogue.ts), which is every command its CLI routes, the ones it
// handles itself (auth, pull, wait …) included, and which its `--help` is printed from. A verb `tab.style` is the
// command `tab style`; one without a dot (`wait`, `write`) stands alone and is looked for after the app's own
// command (`liveknowledge write`) or opening a code span (`` `write <kb> <page>` ``). A resource alias counts
// (`el add` for `element add`), and so does a command word that names the verb (`edit`, `schema`).
//
// A page's text counts for an app when it sits outside every <AppNote>, or inside one whose `app` names it, with its
// <Cli /> and <Per> read as that app's words.

type Catalogue = {
  VERBS: readonly { id: string }[];
  /** None in livemanage, whose resources have one name each. */
  RESOURCE_ALIASES?: Readonly<Record<string, string>>;
  /** None in livesites: `edit` and `schema` drew elements, which a site never holds. */
  COMMAND_ALIASES?: Readonly<Record<string, string>>;
};

const APPS: Record<string, Catalogue> = {
  livediagram,
  liveplanner,
  livedocuments,
  livedesign,
  liveknowledge,
  livesites,
  livemanage,
};

const DEVELOPERS = fileURLToPath(new URL('../../app/developers/', import.meta.url));
const CLI_PAGES = ['cli', 'liveknowledge-cli'];

function mdxUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return mdxUnder(path);
    return name.endsWith('.mdx') ? [path] : [];
  });
}

const PAGES = CLI_PAGES.flatMap((dir) => mdxUnder(join(DEVELOPERS, dir))).map((path) =>
  readFileSync(path, 'utf8'),
);

const APP_NOTE = /<AppNote app="([^"]+)">([\s\S]*?)<\/AppNote>/g;

/** What `app`'s readers see of a page: its AppNotes for other apps taken out. */
const textFor = (page: string, app: string) => {
  const own = page.replace(APP_NOTE, (_, apps: string, body: string) =>
    apps.split(',').some((a) => a.trim() === app) ? body : '',
  );
  // Its <Cli /> and <Per> as the app's readers read them.
  return isAppId(app) ? scopeWords(own, app) : own;
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A word standing alone after the app's command (`liveknowledge write`), or opening a code span (`` `write <kb>` ``). */
const standalone = (app: string, words: string[]) =>
  words.map((w) => `(?:${escape(app)} |\`)${escape(w)}`);

/** The ways a verb's command can be written, as one pattern on word boundaries. */
function commandPattern(app: string, id: string, catalogue: Catalogue): RegExp {
  // A command word that names the verb directly (`edit` for changeset apply, `schema` for schema view).
  const direct = Object.entries(catalogue.COMMAND_ALIASES ?? {})
    .filter(([, to]) => to === id)
    .map(([alias]) => alias);
  const dot = id.indexOf('.');
  const forms = standalone(app, dot < 0 ? [id, ...direct] : direct);
  if (dot >= 0) {
    const resource = id.slice(0, dot);
    const names = [
      resource,
      ...Object.entries(catalogue.RESOURCE_ALIASES ?? {})
        .filter(([, to]) => to === resource)
        .map(([alias]) => alias),
    ];
    forms.push(`(?:${names.map(escape).join('|')}) ${escape(id.slice(dot + 1))}`);
  }
  return new RegExp(`(?<![\\w-])(?:${forms.join('|')})(?![\\w-])`);
}

describe('every CLI command is in the help centre', () => {
  it('reads the developer CLI pages', () => {
    expect(PAGES.length).toBeGreaterThan(10);
  });

  for (const [app, catalogue] of Object.entries(APPS)) {
    it(`names each ${app} command on a page ${app}'s readers see`, () => {
      const text = PAGES.map((page) => textFor(page, app)).join('\n');
      expect(catalogue.VERBS.length).toBeGreaterThan(20);
      const missing = catalogue.VERBS.map((v) => v.id).filter(
        (id) => !commandPattern(app, id, catalogue).test(text),
      );
      expect(missing.map((id) => id.replace('.', ' '))).toEqual([]);
    });
  }

  it('names `liveworkspace find`', () => {
    const text = PAGES.join('\n');
    expect(text).toMatch(/liveworkspace find/);
  });
});
