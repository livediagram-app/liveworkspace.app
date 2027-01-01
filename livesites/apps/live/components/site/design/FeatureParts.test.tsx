// @vitest-environment jsdom
// A feature's words, its quiet add buttons and where details sit (docs/specs/004-interface-design/site-editor.md "Right
// panel"; section-library.md "A feature's subtitle and detail").
import { useEffect, useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  insertSection,
  resolveProps,
  setNodeProps,
  walkNodes,
  type Site,
  type SiteNode,
} from '@livesites/design/site';
import { blankSite, buildSection, itemParts, type ItemContent } from '@livesites/templates/site';
import type { PropEditor } from '../SiteDesignPanel';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const setSiteEditor = vi.fn<(v: unknown) => void>();
vi.mock('../site-editor-store', async (orig) => ({
  ...(await orig<object>()),
  setSiteEditor: (v: unknown) => setSiteEditor(v),
}));
const { DetailsSit, FeatureParts } = await import('./FeatureParts');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const JOBS: ItemContent[] = [
  { title: 'Head of Design', text: 'Leads nine.' },
  { title: 'Designer', text: 'Drew maps.' },
];
function siteWith(items: ItemContent[], variant = 'features.list'): Site {
  const site = blankSite('Maya');
  return insertSection(site, site.pages[0]!.id, {
    ...buildSection(variant, { items }, { sample: false }),
    id: 'feat',
  });
}
const sec = (site: Site) => site.sections.find((s) => s.id === 'feat')!;
let now: Site;

/** The panel over a site that takes its changes, as the editor's does. */
function Panel({ start, item = 0, whole = true }: { start: Site; item?: number; whole?: boolean }) {
  const [site, setSite] = useState(start);
  useEffect(() => {
    now = site;
  }, [site]);
  const commit = (fn: (s: Site) => Site) => setSite(fn);
  const editorFor = (node: SiteNode): PropEditor => ({
    node,
    props: resolveProps(node, 'desktop'),
    bp: 'desktop',
    overridden: new Set(),
    set: (patch) => commit((s) => setNodeProps(s, 'feat', node.id, 'desktop', patch)),
    reset: vi.fn(),
    site,
    live: { set: vi.fn(), end: vi.fn(), cancel: vi.fn() },
  });
  const section = sec(site);
  return (
    <>
      <FeatureParts
        site={site}
        section={section}
        itemId={itemParts(site, section)[item]?.id ?? 'none'}
        whole={whole}
        editorFor={editorFor}
        commit={commit}
      />
      <DetailsSit site={site} section={section} commit={commit} />
    </>
  );
}
const parts = () => itemParts(now, sec(now)).map(({ id: _id, ...p }) => p);

describe('FeatureParts', () => {
  it('keeps a simple item simple: its words, and a quiet button for each part', async () => {
    render(<Panel start={siteWith(JOBS)} />);
    expect(screen.getByRole('textbox', { name: 'Title' })).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Detail' })).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: 'Details Sit' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add Detail' }));
    const detail = await screen.findByRole('textbox', { name: 'Detail' });
    expect(document.activeElement).toBe(detail);
    expect(parts()[0]!.meta).toBeTruthy();
    expect(parts()[1]!.meta).toBeUndefined();
    expect(screen.queryByRole('button', { name: 'Add Detail' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add Subtitle' }));
    expect(await screen.findByRole('textbox', { name: 'Subtitle' })).toBeTruthy();
  });

  it('gives a part to every item', async () => {
    render(<Panel start={siteWith([{ ...JOBS[0]!, subtitle: 'Fernway' }, JOBS[1]!])} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Subtitle to All 2' }));
    expect(await screen.findByRole('textbox', { name: 'Subtitle' })).toBeTruthy();
    expect(parts().every((p) => p.subtitle !== undefined)).toBe(true);
    expect(screen.queryByRole('button', { name: /to All/ })).toBeNull();
  });

  it('offers a detail kept hidden by its own words, and never draws it by itself', async () => {
    const start = siteWith(JOBS);
    const first = [...walkNodes(sec(start).root)].find((n) => n.name === 'Item')!;
    first.children!.push({
      id: 'old',
      type: 'text',
      name: 'Item Meta',
      props: { text: 'March 2018 to the end of 2022', hidden: true },
    });
    render(<Panel start={start} />);
    expect(parts()[0]!.meta).toBeUndefined();
    const show = screen.getByRole('button', { name: 'Show March 2018 to the end of 2022' });
    expect(show.textContent).toBe('Show March 2018 to the end o…');
    fireEvent.click(show);
    await screen.findByRole('textbox', { name: 'Detail' });
    expect(parts()[0]!.meta).toBe('March 2018 to the end of 2022');
  });

  it('shows only the parts when a word of the item is selected, and nothing for another item', () => {
    const { unmount } = render(<Panel start={siteWith(JOBS)} whole={false} />);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add Subtitle' })).toBeTruthy();
    unmount();
    const { container } = render(<Panel start={siteWith(JOBS)} item={9} />);
    expect(container.textContent).toBe('');
  });
});

describe('DetailsSit', () => {
  const dated = JOBS.map((j) => ({ ...j, meta: '2022' }));
  it('sets where they sit, for every item', async () => {
    render(<Panel start={siteWith(dated)} />);
    expect(screen.getByRole('radio', { name: 'Above' }).ariaChecked).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: 'Own Column' }));
    expect(await screen.findByText('The same for every item in this section.')).toBeTruthy();
    expect(sec(now).root.props.details).toBe('column');
  });

  it('says so where a layout has no room for a column', async () => {
    render(<Panel start={siteWith(dated, 'features.grid')} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Own Column' }));
    expect(await screen.findByText(/no room for a column/)).toBeTruthy();
  });
});
