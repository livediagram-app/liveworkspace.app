// A pull file read as its item, offline and read-only (each product's docs/specs/015-api/blueprints/cli.md
// "Addressing", CLI70): `<noun> view`, `tab ls` and `tab view` render it with the product's own views, with each tab's
// pulled revision; any other verb given one exits 2. No host, profile or credential is read.

import { ApiError } from '@liveworkspace/api-client';
import { CliError } from '../cli-error';
import { EXIT } from '../exit-codes';
import type { CliIo } from '../io';
import { refOf, type CliItem, type ItemInput } from './item';
import type { FileTab, PullFiles } from './pull-file';

export type ViewInput = ItemInput & {
  tab?: string;
  // Defaulted by the verb's input.
  view: string;
  ref?: string;
  text?: string;
  budget?: number;
  only?: string;
  coarse?: boolean;
  style?: boolean;
  all?: boolean;
  json?: boolean;
  raw?: boolean;
};

export type ViewContext = { rev: number | undefined; tabIds: string[] };
type TabRow = { id: string; name: string; orderIndex: number };

export type PullFileViewsBinding<File, Tab extends FileTab, Facts> = {
  item: CliItem;
  files: PullFiles<File, Tab>;
  // What the log line calls the file's item.
  logged: string;
  resolveTab: (
    tabs: TabRow[],
    tab: string | undefined,
    ref: string,
    log: (line: string) => void,
  ) => { id: string };
  tabListOf: (tabs: TabRow[]) => unknown;
  headerFactsOf: (tab: Tab, context: ViewContext) => Facts;
  overviewView: (
    item: { id: string; name: string; savedAt: number },
    tabs: { id: string; outOfScope: false; facts: Facts }[],
    options: { now: number; door: 'cli' },
  ) => { text: string };
  // When the item was saved, as its overview dates it.
  savedAtOf: (file: File) => number;
  // `tab view`, past `--raw`.
  tabView: (tab: Tab, input: ViewInput, context: ViewContext) => unknown;
};

export function createPullFileViews<File, Tab extends FileTab, Facts>({
  item,
  files,
  logged,
  resolveTab,
  tabListOf,
  headerFactsOf,
  overviewView,
  savedAtOf,
  tabView,
}: PullFileViewsBinding<File, Tab, Facts>) {
  const overviewVerb = `${item.noun}.view`;
  const readable = [overviewVerb, 'tab.ls', 'tab.view'];

  // The pull file a verb's reference names, or null when it names none (a name, a prefix, a link).
  async function pullFileOf(
    io: CliIo,
    input: ItemInput,
  ): Promise<{ path: string; file: File } | null> {
    const path: unknown = input[item.arg];
    if (typeof path !== 'string' || !path.endsWith(files.suffix)) return null;
    const text = await io.files.read(path);
    if (text === null) return null;
    const parsed = files.parse(text);
    if (!parsed.ok)
      throw new CliError({
        exit: EXIT.rejected,
        code: 'invalid_pull_file',
        message: `${path}: ${parsed.message}`,
      });
    return { path, file: parsed.file };
  }

  function pullFileView(
    verb: { id: string },
    input: ViewInput,
    { path, file }: { path: string; file: File },
    now: number,
    log: (line: string) => void,
  ): unknown {
    const { id, name, tabs } = files.itemOf(file);
    if (!readable.includes(verb.id))
      throw new CliError({
        exit: EXIT.usage,
        code: 'usage',
        message: `${path} is a pull file: only ${item.noun} view, tab ls and tab view read it`,
        hint: `name the ${item.word} instead of the file: ${id}`,
      });
    log(`address ${logged} file ${path}`);
    const rows = tabs.map((t, orderIndex) => ({ id: t.id, name: t.name, orderIndex }));
    if (verb.id === 'tab.ls') return { tabs: tabListOf(rows) };
    const contextOf = (tab: Tab): ViewContext => ({
      rev: files.syncOf(file).tabs[tab.id]?.rev,
      tabIds: rows.map((t) => t.id),
    });
    if (verb.id === overviewVerb) {
      const facts = tabs.map((tab) => ({
        id: tab.id,
        outOfScope: false as const,
        facts: headerFactsOf(tab, contextOf(tab)),
      }));
      const overview = { id, name, savedAt: savedAtOf(file) };
      return { text: overviewView(overview, facts, { now, door: 'cli' }).text };
    }
    const summary = resolveTab(rows, input.tab, refOf(item, input), log);
    const tab = tabs.find((t) => t.id === summary.id)!;
    return input.raw ? { json: tab } : tabView(tab, input, contextOf(tab));
  }

  return { pullFileOf, pullFileView };
}

type Rendered =
  { ok: true; text: string; json: unknown } | { ok: false; refusal: { error: string } };

export type CanvasViewBinding<Tab, Request> = {
  // The api's view over one tab, and what it asks each view for (the product's views and api-schema).
  renderView: (request: Request, tab: Tab, context: ViewContext) => Rendered;
  required: Partial<Record<string, string>>;
  invalidValue: string;
};

// `tab view` of a canvas tab, as the api would answer it. livesites has its own, over a site's pages.
export const createCanvasView =
  <Tab, Request>({ renderView, required, invalidValue }: CanvasViewBinding<Tab, Request>) =>
  (tab: Tab, input: ViewInput, context: ViewContext): unknown => {
    const { view } = input;
    // The api refuses a view without the value it needs before it renders; so does this.
    const needs = required[view];
    if (needs !== undefined && (needs === 'ref' ? input.ref : input.text) === undefined)
      throw new ApiError(
        400,
        JSON.stringify({ error: invalidValue, message: `view ${view} needs ${needs}` }),
      );
    const rendered = renderView(
      {
        view,
        door: 'cli',
        ...(input.budget === undefined ? {} : { budget: input.budget }),
        ...(input.only === undefined ? {} : { only: input.only }),
        ...(input.ref === undefined ? {} : { ref: input.ref }),
        ...(input.text === undefined ? {} : { q: input.text }),
        ...(input.coarse ? { coarse: true } : {}),
        ...(input.style ? { style: true } : {}),
        ...(input.all ? { all: true } : {}),
      } as Request,
      tab,
      context,
    );
    // A refusal reads as the api's would: the same codes, the same wording.
    if (!rendered.ok) {
      const status = rendered.refusal.error === 'invalid_value' ? 400 : 404;
      throw new ApiError(status, JSON.stringify(rendered.refusal));
    }
    return input.json ? { json: rendered.json } : { text: rendered.text };
  };
