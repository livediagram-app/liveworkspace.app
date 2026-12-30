// A pull file read as a site, offline and read-only (docs/specs/015-api/blueprints/cli.md "Addressing", CLI70):
// `site view`, `tab ls` and `tab view` render it with the views the site has, with each tab's pulled revision;
// any other verb given one exits 2. No host, profile or credential is read.

import { resolveTab, tabListOf, tabSiteView, type Verb } from '@livesites/agent-verbs';
import { READ_SITE_DEFAULT_BUDGET } from '@livesites/agent-verbs/mcp';
import { buildViewModel, commentsView, headerFactsOf, overviewView } from '@livesites/site-views';
import type { TAB_VIEW_NAMES } from '@livesites/api-schema';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { CliError } from '../output/cli-error';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import { parsePullFile, PULL_FILE_SUFFIX, type PullFile } from '../sync/pull-file';

const READABLE = ['site.view', 'tab.ls', 'tab.view'];

export type ViewInput = {
  site: string;
  tab?: string;
  // Defaulted to the site view by the verb's input.
  view: 'site' | (typeof TAB_VIEW_NAMES)[number];
  ref?: string;
  budget?: number;
  all?: boolean;
  json?: boolean;
  raw?: boolean;
};

// The pull file a verb's `<site>` names, or null when it names none (a name, a prefix, a link).
export async function pullFileOf(
  io: CliIo,
  input: Record<string, unknown>,
): Promise<{ path: string; file: PullFile } | null> {
  const site = input.site;
  if (typeof site !== 'string' || !site.endsWith(PULL_FILE_SUFFIX)) return null;
  const text = await io.files.read(site);
  if (text === null) return null;
  const parsed = parsePullFile(text);
  if (!parsed.ok)
    throw new CliError({
      exit: EXIT.rejected,
      code: 'invalid_pull_file',
      message: `${site}: ${parsed.message}`,
    });
  return { path: site, file: parsed.file };
}

const tabIdsOf = (file: PullFile) => file.site.tabs.map((t) => t.id);

const summariesOf = (file: PullFile) =>
  file.site.tabs.map((t, orderIndex) => ({ id: t.id, name: t.name, orderIndex }));

export function pullFileView(
  verb: Verb,
  input: ViewInput,
  { path, file }: { path: string; file: PullFile },
  now: number,
  log: (line: string) => void,
): unknown {
  if (!READABLE.includes(verb.id))
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: `${path} is a pull file: only site view, tab ls and tab view read it`,
      hint: `name the site instead of the file: ${file.site.id}`,
    });
  log(`address design file ${path}`);
  const { site: siteItem, livesitesSync: sync } = file;
  if (verb.id === 'tab.ls') return { tabs: tabListOf(summariesOf(file)) };
  const tabIds = tabIdsOf(file);
  if (verb.id === 'site.view') {
    const tabs = siteItem.tabs.map((tab) => ({
      id: tab.id,
      outOfScope: false as const,
      facts: headerFactsOf(tab, { rev: sync.tabs[tab.id]?.rev, tabIds }),
    }));
    const result = overviewView(
      { id: siteItem.id, name: siteItem.name, savedAt: sync.pulledAt },
      tabs,
      {
        now,
        door: 'cli',
      },
    );
    return { text: result.text };
  }
  const summary = resolveTab(summariesOf(file), input.tab, input.site, log);
  const tab = siteItem.tabs.find((t) => t.id === summary.id)!;
  if (input.raw) return { json: tab };
  const budget = input.budget === undefined ? {} : { budget: input.budget };
  if (input.view === 'comments') {
    const model = buildViewModel(tab, { rev: sync.tabs[tab.id]?.rev, tabIds });
    const view = commentsView(model, {
      ...budget,
      door: 'cli',
      ...(input.all ? { all: true } : {}),
    });
    return input.json ? { json: view.json } : { text: view.text };
  }
  const view = tabSiteView(tab, {
    budget: READ_SITE_DEFAULT_BUDGET,
    ...budget,
    ...(input.ref === undefined ? {} : { ref: input.ref }),
  });
  // A refusal reads as the site's would.
  if (!view.ok) throw new CliError({ exit: EXIT.notFound, code: view.code, message: view.message });
  return { text: view.text };
}
