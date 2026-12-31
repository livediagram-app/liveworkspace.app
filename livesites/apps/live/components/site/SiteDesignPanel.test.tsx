// @vitest-environment jsdom
// What the Design panel offers for a selection (docs/specs/004-interface-design/site-editor.md "Right panel"): a header's
// When Scrolling, a feature's Content and Details Sit, and a section's Pictures with one picture's own choice.
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SITE_HEADER,
  insertSection,
  walkNodes,
  type Site,
  type SiteNode,
} from '@livesites/design/site';
import { blankSite, buildSection, type SectionContent } from '@livesites/templates/site';
import { resetSiteEditorForTests, setSiteEditor } from './site-editor-store';

let now: Site;
let commit: (fn: (s: Site) => Site) => void;
vi.mock('./useSite', () => ({ useSite: () => ({ site: now, commit, canEdit: true }) }));
vi.mock('./useLiveSiteEdit', () => ({
  useLiveSiteEdit: () => ({ change: vi.fn(), end: vi.fn(), cancel: vi.fn() }),
}));
vi.mock('./items/ItemsGroup', () => ({ SectionItemsGroups: () => null }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const { SiteDesignPanel } = await import('./SiteDesignPanel');

function Editor({ start }: { start: Site }) {
  const [site, setSite] = useState(start);
  // The panel reads the site through useSite, which the editor's context would hand it.
  provide(site, setSite);
  return <SiteDesignPanel />;
}
const provide = (site: Site, set: (fn: (s: Site) => Site) => void) => {
  now = site;
  commit = set;
};

const SRC = 'https://pictures.example/ferry.png';
function siteWith(variant: string, content: SectionContent): Site {
  const site = blankSite('Studio');
  return insertSection(site, site.pages[0]!.id, {
    ...buildSection(variant, content, { sample: false }),
    id: 'mine',
  });
}
const rootOf = (id = 'mine') => now.sections.find((s) => s.id === id)!.root;
const find = (is: (n: SiteNode) => boolean) => [...walkNodes(rootOf())].find(is)!;
const select = (sectionId: string, nodeId: string | null = null) =>
  act(() => setSiteEditor({ selection: { sectionId, nodeId } }));
const group = (title: string) => document.querySelector(`[data-panel-section="${title}"]`);

beforeEach(() => resetSiteEditorForTests());
afterEach(cleanup);

describe('SiteDesignPanel', () => {
  it('offers a header When Scrolling, and no other section', async () => {
    const start = siteWith('features.list', { items: [{ title: 'One' }] });
    const header = start.sections.find((s) => s.pageId === SITE_HEADER)!;
    render(<Editor start={start} />);
    select(header.id);
    fireEvent.click(await screen.findByRole('radio', { name: 'Scrolls Away' }));
    expect(rootOf(header.id).props.sticky).toBeUndefined();
    fireEvent.click(await screen.findByRole('radio', { name: 'Stays in View' }));
    expect(rootOf(header.id).props.sticky).toBe(true);
    select('mine');
    expect(group('When Scrolling')).toBeNull();
    expect(group('Pictures')).toBeNull();
  });

  it('offers a feature its words and where its details sit, set for the whole section', async () => {
    render(
      <Editor start={siteWith('features.list', { items: [{ title: 'One', meta: '2022' }] })} />,
    );
    select('mine', find((n) => n.name === 'Item').id);
    expect(await screen.findByRole('textbox', { name: 'Detail' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Beside' }));
    expect(rootOf().props.details).toBe('beside');
  });

  it('sets a section’s pictures at once, and one picture’s own whatever the size shown', async () => {
    render(
      <Editor
        start={siteWith('work.grid', { items: [{ title: 'Ferry', image: { src: SRC } }] })}
      />,
    );
    act(() => setSiteEditor({ breakpoint: 'phone' }));
    select('mine');
    fireEvent.click(await screen.findByRole('radio', { name: 'Own Shape' }));
    expect(rootOf().props.pictures).toEqual({ show: 'own' });
    const picture = () => find((n) => n.type === 'image');
    select('mine', picture().id);
    fireEvent.click(await screen.findByRole('radio', { name: 'Fill' }));
    expect(picture().props.show).toBe('fill');
    expect(picture().overrides?.phone?.show).toBeUndefined();
    fireEvent.click(await screen.findByRole('radio', { name: 'Bottom' }));
    expect(picture().props.focus).toBe('bottom');
    fireEvent.click(screen.getByRole('button', { name: 'Use the Section’s Choice' }));
    expect(picture().props.show).toBeUndefined();
    expect(picture().props.focus).toBeUndefined();
  });
});
