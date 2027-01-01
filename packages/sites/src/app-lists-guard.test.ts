import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { appListsMissingOne } from './app-lists-testing';
import { APP_NAMES, type AppName } from './index';

// No list forgets an app (liveworkspace/docs/specs/002-architecture/integrating-an-app.md "Hidden in some places"): a
// list in the code that names four or more of the apps names them all, or its file is marked here with the apps it
// leaves out and why. A list that asks @liveworkspace/sites for a place's apps names none, so it needs no mark.

const ROOT = resolve(__dirname, '../../..');

type Mark = { hides: readonly AppName[]; why: string };
const mark = (why: string, ...hides: AppName[]): Mark => ({ hides, why });

const NO_FRAME = 'Apps that serve a workbench frame; livehuddle and livesites serve none';
const NO_MCP = 'livehuddle has no MCP server and no CLI';
const NOT_ASK_SOURCE =
  'Apps Ask reads from outside the knowledgebase; a site has no text door for it';
const MIGRATION = 'The move of old livediagram data, over before the later apps';
const TOUR = 'livesites has no tour yet; the front door shows its scene';
const CONTENT = 'The apps a site takes content from; livehuddle has none to give';

const MARKED: Readonly<Record<string, Mark>> = {
  'livediagram/apps/editor/components/dialogs/RetiredPartsDialog.tsx': mark(
    MIGRATION,
    'livehuddle',
    'liveknowledge',
    'livesites',
  ),
  'livehuddle/packages/document/src/team-utility-kinds.ts': mark(
    NO_FRAME,
    'livehuddle',
    'livesites',
  ),
  'liveknowledge/apps/editor/components/ask/ItemSourceCard.tsx': mark(
    NOT_ASK_SOURCE,
    'liveknowledge',
    'livesites',
  ),
  'liveknowledge/apps/marketing/components/feature-art/workspace.tsx': mark(
    'A drawing of what a page can embed; a site cannot be',
    'liveknowledge',
    'livesites',
  ),
  'liveknowledge/packages/agent-verbs/src/mcp/knowledge-schema.ts': mark(
    'Apps with Send to Knowledge Base; livesites has none',
    'liveknowledge',
    'livesites',
  ),
  'liveknowledge/packages/api-schema/src/knowledge-sources.ts': mark(
    NOT_ASK_SOURCE,
    'liveknowledge',
    'livesites',
  ),
  'liveknowledge/packages/knowledge/src/publish/publish-embed.ts': mark(
    NO_FRAME,
    'livehuddle',
    'livesites',
  ),
  'liveplanner/apps/marketing/components/feature-art/plan-crossapp.tsx': mark(
    'The colours of the apps its scenes draw',
    'livedesign',
    'livesites',
  ),
  'livesites/packages/design/src/site/render-media.ts': mark(NO_FRAME, 'livehuddle', 'livesites'),
  'livesites/apps/api/src/connected/reader-env.ts': mark(CONTENT, 'livehuddle', 'livesites'),
  'livesites/apps/marketing/components/feature-art/site-kit.tsx': mark(
    'The colours of the apps its scenes draw',
    'livediagram',
    'livehuddle',
    'livesites',
  ),
  'livesites/apps/marketing/components/feature-art/sections.tsx': mark(
    CONTENT,
    'livediagram',
    'livehuddle',
    'livesites',
  ),
  'livesites/apps/marketing/lib/connected-kinds.ts': mark(CONTENT, 'livehuddle', 'livesites'),
  'livesites/packages/templates/src/site/section-library.ts': mark(
    CONTENT,
    'livehuddle',
    'livesites',
  ),
  'liveworkspace/apps/cli/scripts/build.mjs': mark(NO_MCP, 'livehuddle'),
  'liveworkspace/apps/extension/src/background/destinations.ts': mark(
    'Where a capture lands; a Space and a site take none',
    'liveplanner',
    'livehuddle',
    'livesites',
  ),
  'liveworkspace/apps/extension/src/sidepanel/AskDock.tsx': mark(
    'The apps Ask cites',
    'livehuddle',
    'livesites',
  ),
  'liveworkspace/apps/extension/src/sidepanel/drop.ts': mark(
    'Where a drop lands; a Space and a site take none',
    'livehuddle',
    'livesites',
  ),
  'liveworkspace/apps/help/editions/livesites/components/illustrations/site.tsx': mark(
    'The colours of the apps its scenes draw',
    'livediagram',
    'livehuddle',
    'livesites',
  ),
  'liveworkspace/apps/mcp/eval/requests.ts': mark(NO_MCP, 'livehuddle'),
  'liveworkspace/apps/mcp/eval/snapshot.mjs': mark(NO_MCP, 'livehuddle'),
  'liveworkspace/apps/mcp/src/app-workers.ts': mark(NO_MCP, 'livehuddle'),
  'liveworkspace/apps/mcp/src/apps.ts': mark(NO_MCP, 'livehuddle'),
  'liveworkspace/apps/mcp/src/grants.ts': mark(
    'The apps every approval page has offered since the first; livesites joined later',
    'livehuddle',
    'livesites',
  ),
  'liveworkspace/apps/migrate/src/plan/context.ts': mark(
    MIGRATION,
    'livehuddle',
    'liveknowledge',
    'livesites',
  ),
  'liveworkspace/apps/site/components/landing/Apps.tsx': mark(TOUR, 'livesites'),
  'liveworkspace/apps/site/components/landing/PromiseArt.tsx': mark(
    'A drawing of one plan with three connected files',
    'livehuddle',
    'liveknowledge',
    'livesites',
  ),
  'liveworkspace/apps/site/components/welcome/art/tools.tsx': mark(NO_MCP, 'livehuddle'),
  'liveworkspace/apps/site/lib/ai.ts': mark(NO_MCP, 'livehuddle'),
  'liveworkspace/apps/site/lib/mcp-connect.ts': mark(NO_MCP, 'livehuddle'),
  'liveworkspace/packages/help-site/src/art/illustrations/account-settings.tsx': mark(
    NO_MCP,
    'livehuddle',
  ),
  'packages/api-kit/src/mcp-apps.ts': mark(NO_MCP, 'livehuddle'),
  'packages/connected-content/src/types.ts': mark(CONTENT, 'livehuddle', 'livesites'),
  'packages/index-client/src/site-sources.ts': mark(CONTENT, 'livehuddle', 'livesites'),
  'packages/element-model/src/live-item.ts': mark(NO_FRAME, 'livehuddle', 'livesites'),
  'packages/explorer/src/kits.tsx': mark(
    "The first kit's apps, for its border's colours",
    'livedesign',
    'liveknowledge',
    'livesites',
  ),
  'packages/index-client/src/item-calls.ts': mark(NO_FRAME, 'livehuddle', 'livesites'),
  'packages/index-client/src/knowledge-sources.ts': mark(
    NOT_ASK_SOURCE,
    'liveknowledge',
    'livesites',
  ),
  'packages/index-client/src/sheet-sources.ts': mark(
    'Apps with charts a sheet can feed',
    'liveplanner',
    'livehuddle',
    'livesites',
  ),
  'packages/marketing-site/src/components/together/TogetherArt.tsx': mark(
    'A drawing of the handoffs',
    'livediagram',
    'liveplanner',
  ),
  'packages/marketing-site/src/components/tour/TourDialog.tsx': mark(TOUR, 'livesites'),
  'packages/marketing-site/src/lib/together.ts': mark(
    'Each card names the apps its handoff joins',
    'liveplanner',
    'livehuddle',
    'liveknowledge',
    'livesites',
  ),
  'packages/marketing-site/src/lib/tours.ts': mark(TOUR, 'livesites'),
  'packages/migration/src/contract.ts': mark(MIGRATION, 'livehuddle', 'liveknowledge', 'livesites'),
  'packages/migration/src/split-model.ts': mark(
    MIGRATION,
    'livehuddle',
    'liveknowledge',
    'livesites',
  ),
  'packages/settings-ui/src/account-panels/extension/ExtensionPanel.tsx': mark(
    "The apps the side panel's picture shows",
    'livediagram',
    'livehuddle',
    'livesites',
  ),
  'packages/sites/src/www.ts': mark(
    'Domains that were live before the move to www.',
    'livehuddle',
    'liveknowledge',
    'livesites',
  ),
  'packages/workbench/src/components/primitives/WorkbenchHelp.tsx': mark(
    'The apps whose help holds each article',
    'liveplanner',
    'livehuddle',
    'liveknowledge',
    'livesites',
  ),
};

// Lists of what one article or one kit is about, checked by their own tests: the help catalogue's `apps` and the kits.
const PER_ITEM = /^packages\/(?:help-registry\/src\/catalogue\/|index-client\/src\/kits\.ts$)/;
const NOT_PRODUCT = /\.(?:test|spec)\.|\.d\.ts$|generated|\/e2e\/|testing|fixtures|test-kit/;

function sources(): string[] {
  return execFileSync('git', ['ls-files', '*.ts', '*.tsx', '*.mjs'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
    .split('\n')
    .filter((f) => f && !NOT_PRODUCT.test(f) && !PER_ITEM.test(f));
}

describe('the scan', () => {
  const dir = mkdtempSync(join(tmpdir(), 'app-lists-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const missing = (text: string) => {
    const path = join(dir, 'x.tsx');
    writeFileSync(path, text);
    return appListsMissingOne([{ file: 'x.tsx', path }]).map((l) => l.missing);
  };

  it('finds an array, an object, a union and rows that leave an app out', () => {
    const six = APP_NAMES.filter((a) => a !== 'livesites');
    const q = six.map((a) => `'${a}'`);
    expect(missing(`const A = [${q.join(', ')}];`)).toEqual([['livesites']]);
    expect(missing(`const A = [${six.map((a) => `'${a}.app'`).join(', ')}];`)).toEqual([
      ['livesites'],
    ]);
    expect(missing(`const A = {${six.map((a) => `${a}: 1`).join(', ')}};`)).toEqual([
      ['livesites'],
    ]);
    expect(missing(`type A = ${q.join(' | ')};`)).toEqual([['livesites']]);
    expect(missing(`const A = [${q.map((a) => `{ x: 1, app: ${a} }`).join(', ')}];`)).toEqual([
      ['livesites'],
    ]);
    expect(missing(`const A = [${q.map((a) => `[${a}, 'Word']`).join(', ')}];`)).toEqual([
      ['livesites'],
    ]);
  });

  it('reads what a row is about, never the apps it holds', () => {
    const row = (app: string) =>
      `{ label: 'x', /* an app */ app: '${app}', apps: ['livediagram'] }`;
    expect(missing(`const A = [${APP_NAMES.map(row).join(', ')}];`)).toEqual([]);
    const holds = APP_NAMES.map((app) => `{ label: 'x', apps: ['${app}'] }`);
    expect(missing(`const A = [${holds.slice(1).join(', ')}];`)).toEqual([]);
  });

  it('passes a list of every app, and one of three', () => {
    expect(missing(`const A = [${APP_NAMES.map((a) => `'${a}'`).join(', ')}];`)).toEqual([]);
    expect(missing(`const A = ['livediagram', 'liveplanner', 'livedesign'];`)).toEqual([]);
  });
});

describe('every list of the apps', () => {
  const found = appListsMissingOne(
    sources()
      .map((file) => ({ file, path: resolve(ROOT, file) }))
      .filter(({ path }) => {
        const text = readFileSync(path, 'utf8');
        return APP_NAMES.filter((app) => text.includes(app)).length >= 4;
      }),
  );

  it('names every app, or its file is marked with the ones it hides and why', () => {
    const wrong = found.flatMap(({ file, line, missing }) => {
      const unmarked = missing.filter((app) => !MARKED[file]?.hides.includes(app));
      return unmarked.length ? [`${file}:${line} leaves out ${unmarked.join(', ')}`] : [];
    });
    expect(wrong).toEqual([]);
  });

  it('has no mark for an app its file no longer leaves out', () => {
    const stale = Object.entries(MARKED).flatMap(([file, { hides }]) => {
      const missing = new Set(found.filter((l) => l.file === file).flatMap((l) => l.missing));
      return hides.filter((app) => !missing.has(app)).map((app) => `${file}: ${app}`);
    });
    expect(stale).toEqual([]);
  });
});
