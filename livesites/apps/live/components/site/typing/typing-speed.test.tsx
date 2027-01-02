// @vitest-environment jsdom
// Typing on a page of 40 sections stays as fast as it was (docs/specs/004-interface-design/blueprints/site-editor-chrome.md
// "Typing while others change the page"): a key costs nothing of the page, and someone else's change one section.
import { beforeEach, expect, it, vi } from 'vitest';
import { insertSection, setNodeProps, type Site } from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { resetSiteEditorForTests, setSiteEditor } from '../site-editor-store';
import { editableInJsdom, nodesOf, twoPeople } from './two-people';

vi.mock('../site-view', async (orig) => {
  const view = { fit: vi.fn(), section: vi.fn() };
  return { ...(await orig<object>()), useSiteView: () => view };
});
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('../site-fonts-settled', () => ({ useFontsSettled: () => true }));

const SECTIONS = 40;
const KEYS = 200;
/** 200 keys measured at 8 to 14 ms and a change at 13 to 17 ms (2027-01-02, 4 cores), main and this alike; each budget
 *  is about ten times that. */
const KEYS_MS = 100;
const CHANGE_MS = 150;

beforeEach(() => {
  editableInJsdom();
  resetSiteEditorForTests();
  setSiteEditor({ placed: true });
  if (!globalThis.CSS?.escape) vi.stubGlobal('CSS', { escape: (s: string) => s });
});

it(`types and takes someone else's changes on a page of ${SECTIONS} sections`, () => {
  let site: Site = blankSite('Long');
  const home = site.pages[0]!.id;
  const own = buildSection('features.grid');
  site = insertSection(site, home, own);
  for (let i = 1; i < SECTIONS; i++)
    site = insertSection(site, home, buildSection(i % 2 ? 'features.grid' : 'hero.centred'));
  const [words, beside] = nodesOf(own.root).filter((n) => n.type === 'text');
  const two = twoPeople(site);
  const el = two.open(own.id, words!.id);
  const text = el.firstChild as Text;

  const keys = cpuLeastMsOf(() => {
    for (let i = 0; i < KEYS; i++) {
      el.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'a', bubbles: true, composed: true, cancelable: true }),
      );
      text.data += 'a';
      el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
    }
  });
  let n = 0;
  const change = cpuLeastMsOf(
    () =>
      two.other((s) => setNodeProps(s, own.id, beside!.id, 'desktop', { text: `Theirs ${n++}` })),
    15,
  );
  if (process.env.SHOW_SPEED) console.log(`SPEED ${KEYS} keys ${keys} ms, change ${change} ms`);
  expect(two.node(beside!.id).textContent).toBe(`Theirs ${n - 1}`);
  expect(keys).toBeLessThan(cpuBudgetMs(KEYS_MS));
  expect(change).toBeLessThan(cpuBudgetMs(CHANGE_MS));
});
