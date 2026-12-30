// The template door into livesites (liveworkspace/docs/specs/004-index/kits.md "The apps' door"; docs/specs/015-api/api.md
// "Internal"): a new site from one of its templates, a project kit's part, made through the import door's path with
// source `template`. Every kit part of livesites names a template this file builds, so a renamed or retired template
// fails here, never in a person's run.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BESIDE_KIND_IDS,
  BESIDE_KINDS,
  KIT_LINK_KINDS,
  kitPartsOf,
} from '@liveworkspace/index-client';
import { parseSiteEnvelope } from '@livesites/design';

// The index as the owner reaches it with this app's key: the items it is asked to make.
const { made } = vi.hoisted(() => ({
  made: [] as {
    id: string;
    app: string;
    title?: string;
    folderId?: string | null;
    source?: string;
  }[],
}));
vi.mock('../index-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../index-service')>()),
  indexFor: (_env: unknown, caller: { personId: string }) => ({
    createItem: async (input: (typeof made)[number]) => {
      made.push({ ...input, owner: caller.personId } as (typeof made)[number]);
      return { item: { id: input.id }, grant: {} };
    },
    deleteItem: async () => {},
  }),
}));

import { sqliteD1 } from '../test-sqlite-d1';
import { readSiteFile } from '../site-room/site-file';
import { handleInternalItems } from './internal-items';
import { templateSiteFile } from './internal-template';

const KEY = 'index-key';
const OWNER = 'user_ada';
// The kit parts livesites makes, and the site templates the apps' door is asked for beside them, so the checks below
// hold whether or not a kit names livesites yet.
const PARTS = [
  ...kitPartsOf('livesites'),
  { template: 'wireframe-website', name: 'Site' },
  { template: 'wireframe-portfolio', name: 'Portfolio' },
  { template: 'wireframe-blog', name: 'Blog' },
];

beforeEach(() => {
  made.length = 0;
});
afterEach(() => vi.restoreAllMocks());

function arrange() {
  const db = sqliteD1({ INDEX_KEY: KEY });
  const send = (method: string, path: string, body?: unknown) =>
    handleInternalItems(
      new Request(`https://api.test/api/internal/items/${path}`, {
        method,
        headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
      db.env,
    );
  return { db, send };
}

const tabsOf = (text: string) => {
  const parsed = parseSiteEnvelope(text);
  if (!parsed.ok) throw new Error(parsed.failure);
  return parsed.envelope.site.tabs;
};

describe('the template file', () => {
  it('builds every kit part’s template, which the import’s reader takes', () => {
    expect(PARTS.length).toBeGreaterThan(0);
    for (const part of PARTS) {
      const file = templateSiteFile(part.template, `Apollo ${part.name}`);
      expect(file, part.template).not.toBeNull();
      const tabs = tabsOf(file!);
      expect(tabs.length, part.template).toBeGreaterThan(0);
      // Its scaffold, not a blank tab: an article keeps its words beside the elements, and a plan its cards beside
      // its board, so the file is measured whole.
      expect(tabs[0]!.templateChosen, part.template).toBe(true);
      // Every part opens as a site (kits.md "The catalogue"), never on Start a Site or a wireframe tab: a fork kind
      // makes its closest site (section-library.md "The fork's template kinds").
      expect(tabs, part.template).toHaveLength(1);
      expect(tabs[0]!.site?.pages.length, part.template).toBeGreaterThan(0);
      expect(tabs[0]!.elements, part.template).toEqual([]);
      if (part.template === 'saas') expect(tabs[0]!.site?.settings.template).toBe('saas');
      expect(file!.length, part.template).toBeGreaterThan(1500);
      expect(readSiteFile(file!).ok, part.template).toBe(true);
    }
  });

  // Its first tab is named as /new names it (kits.md "The apps' door"), never the blank tab's "Tab 1".
  it('names its first tab after the template, as /new does', () => {
    expect(tabsOf(templateSiteFile('wireframe-website', 'Apollo')!)[0]!.name).toBe('Shiftwell');
    const blank = tabsOf(templateSiteFile('blank-wireframe-browser', 'Apollo Site')!)[0]!;
    expect(blank.name).toBe('Apollo Site');
    expect(blank.site?.settings.name).toBe('Apollo Site');
    for (const part of PARTS) {
      expect(tabsOf(templateSiteFile(part.template, 'Apollo')!)[0]!.name, part.template).not.toBe(
        'Tab 1',
      );
    }
  });

  it("builds every template Connect File's wizard lists for livesites (Work Tracker 1814)", () => {
    const templates = BESIDE_KIND_IDS.flatMap((id) =>
      BESIDE_KINDS[id].app === 'livesites' ? BESIDE_KINDS[id].templates : [],
    );
    expect(templates.length).toBeGreaterThan(0);
    for (const template of templates) {
      const file = templateSiteFile(template.id, `Website Relaunch ${template.title}`);
      expect(file, template.id).not.toBeNull();
      expect(readSiteFile(file!).ok, template.id).toBe(true);
    }
  });

  it('builds a whole site from a site template id, its tab named after it', () => {
    for (const id of ['saas', 'bakery', 'architect']) {
      const tabs = tabsOf(templateSiteFile(id, 'Apollo Site')!);
      expect(tabs, id).toHaveLength(1);
      expect(tabs[0]!.site?.settings.template, id).toBe(id);
      expect(tabs[0]!.site!.pages.length, id).toBeGreaterThan(1);
    }
    expect(tabsOf(templateSiteFile('saas', 'Apollo Site')!)[0]!.name).toBe('Shiftwell');
  });

  // A kit's Site shows the kit's other parts (kits.md "Links between parts"): each link connects one section, the
  // template's own of that kind or a new one on Home, and the file still reads.
  it('connects a kit Site’s sections to the parts it shows', () => {
    const linking = kitPartsOf('livesites').filter((part) => part.links?.length);
    expect(linking.length).toBeGreaterThan(0);
    for (const part of linking) {
      const connect = part.links!.map((link, i) => ({
        kind: link.kind,
        app: KIT_LINK_KINDS[link.kind],
        itemId: `item-${i}`,
        name: `Apollo ${link.slot}`,
      }));
      const file = templateSiteFile(part.template, `Apollo ${part.name}`, { connect });
      expect(readSiteFile(file!).ok, part.template).toBe(true);
      const site = tabsOf(file!)[0]!.site!;
      for (const c of connect) {
        const section = site.sections.find((s) => s.source?.itemId === c.itemId);
        expect(section?.kind, `${part.template} ${c.kind}`).toBe(c.kind);
        expect(section?.source).toMatchObject({ kind: c.kind, app: c.app, name: c.name });
        expect(site.pages.some((p) => p.id === section!.pageId)).toBe(true);
      }
    }
    // Without connect the template is as it was: no section linked.
    const plain = tabsOf(templateSiteFile('product-launch', 'Apollo')!)[0]!.site!;
    expect(plain.sections.some((s) => s.source)).toBe(false);
  });

  it('has no file for a kind the app has no template of', () => {
    expect(templateSiteFile('no-such-template', 'Apollo')).toBeNull();
  });
});

describe('POST /api/internal/items/from-template', () => {
  it('makes the owner’s design from the template, with source template', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { send } = arrange();
    const part = PARTS[0]!;
    const name = `Apollo ${part.name}`;
    const res = await send('POST', 'from-template', {
      owner: OWNER,
      folderId: 'F1',
      name,
      template: part.template,
    });
    expect(res.status).toBe(201);
    const { id } = await res.json<{ id: string }>();
    expect(made).toEqual([
      { id, app: 'livesites', title: name, folderId: 'F1', source: 'template', owner: OWNER },
    ]);
    // It is stored, and exports as its own file with the template's tabs.
    const file = await send('GET', `${id}/export?format=file`);
    expect(file.status).toBe(200);
    expect(tabsOf(await file.text()).length).toBe(
      tabsOf(templateSiteFile(part.template, name)!).length,
    );
  });

  it('answers a kind it has no template of 404, making nothing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { send } = arrange();
    const res = await send('POST', 'from-template', {
      owner: OWNER,
      folderId: null,
      name: 'Apollo',
      template: 'no-such-template',
    });
    expect(res.status).toBe(404);
    expect(made).toEqual([]);
  });
});
