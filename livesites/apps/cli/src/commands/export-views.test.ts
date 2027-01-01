// `export --all` (CLI29, E24) and a pull file read offline (CLI70), through the whole command: the suite every product
// CLI runs, over this CLI's formats and views.
import { describe, expect, it } from 'vitest';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import {
  describeExportViews,
  exportViewsKit,
  square,
  type LooseTab,
} from '@liveworkspace/cli-kit/testing/suites/export-views';
import { ITEM } from '../item';
import { run } from '../main';
import { PULL_FILES } from '../sync/pull-file';
import { fakeIo } from '../testing/fake-io';

const facts = {
  item: ITEM,
  files: PULL_FILES,
  fakeIo,
  run,
  host: 'https://livesites.app',
  fields: {},
  counted: { one: 'site', many: 'sites' },
  texts: [],
  drawn: 'SVG',
  unknownFormat: 'md',
  withoutAll: 'add --all',
  fileTabs: (flow: LooseTab) => [
    {
      ...flow,
      site: buildSiteFromTemplate(SITE_TEMPLATES.find((t) => t.id === 'bakery')!),
    },
    { id: 'other-01', name: 'Other', elements: [square('old', 'Old')] },
  ],
  jsonView: null,
};

describeExportViews(facts);

const { offline } = exportViewsKit(facts);

describe('a pull file’s site read offline', () => {
  it('prints the site, one page of it, its comments and the plain tab', async () => {
    const view = (...flags: string[]) => offline(['tab', 'view', 'shop.livesites.json', ...flags]);
    const site = await view();
    expect(site.code).toBe(0);
    expect(site.out).toMatch(/^site "Harbour/);
    // A file has no publish state to print.
    expect(site.out).not.toContain('publishing:');
    expect((await view('--ref', '/', '--budget', '400')).out).toMatch(/^page 1 /);
    const comments = await view('--view', 'comments', '--budget', '400', '--all');
    expect([comments.code, comments.out]).toEqual([0, expect.stringContaining('rev 9')]);
    expect(JSON.parse((await view('--view', 'comments', '--json')).out)).toHaveProperty('header');
    expect(JSON.parse((await view('--raw')).out)).toMatchObject({ id: 'flow-0001' });
  });

  it('says a tab has no site yet, and what drawn elements it still stores', async () => {
    const { code, out } = await offline(['tab', 'view', 'shop.livesites.json', '--tab', 'Other']);
    expect(code).toBe(0);
    expect(out).toContain('This tab has no site yet.');
    expect(out).toContain('still stores 1 drawn element');
  });

  it('refuses a ref the site lacks, and every verb that does not read', async () => {
    const missing = await offline(['tab', 'view', 'shop.livesites.json', '--ref', 'nope']);
    expect([missing.code, missing.err]).toEqual([
      3,
      expect.stringContaining('No page or section "nope" on this site'),
    ]);
    const write = await offline(['site', 'rename', 'shop.livesites.json', 'New']);
    expect([write.code, write.err]).toEqual([
      2,
      expect.stringContaining('is a pull file: only site view, tab ls and tab view read it'),
    ]);
  });
});
