// @vitest-environment jsdom
// A Concept Graphic section's Rows in the Design panel (docs/specs/004-interface-design/site-editor.md "Right panel"),
// and its picture on the canvas once the drawer is in (docs/specs/030-site/section-library.md "Concept graphics").
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  placeComponent,
  saveAsComponent,
  setConceptDrawer,
  type Site,
  type SiteSection,
} from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';
import { loadConceptDrawer } from '@/lib/concept-drawer';
import { renderEditorPage } from '../site-render-cache';
import { ConceptControls } from './ConceptControls';

afterEach(() => {
  cleanup();
  setConceptDrawer(null);
});

function siteWith(variant: string): { site: Site; section: SiteSection } {
  const base = blankSite('Studio');
  const pageId = base.pages[0]!.id;
  const section = { ...buildSection(variant), pageId };
  return { site: { ...base, sections: [...base.sections, section] }, section };
}

function mount(variant: string, start = siteWith(variant)) {
  let { site, section } = start;
  const commit = (fn: (s: Site) => Site) => {
    site = fn(site);
    section = site.sections.find((s) => s.id === section.id)!;
  };
  render(<ConceptControls site={site} section={section} commit={commit} />);
  return { now: () => section, site: () => site };
}

describe('a Concept Graphic’s Rows', () => {
  it('names the group for its graphic and edits its rows, one commit each', () => {
    const { now } = mount('concept.funnel');
    expect(screen.getByText('Funnel')).toBeTruthy();
    const first = screen.getByLabelText<HTMLInputElement>('Tier 1');
    expect(first.value).toBe('Visitors');
    // A funnel draws each tier's value.
    expect(screen.getByLabelText<HTMLInputElement>('Tier 1 note').value).toBe('12,400');
    fireEvent.change(first, { target: { value: 'Walk-ins' } });
    fireEvent.blur(first);
    expect(now().concept!.rows[0]!.label).toBe('Walk-ins');
    fireEvent.click(screen.getByRole('button', { name: 'Add Tier' }));
    expect(now().concept!.rows).toHaveLength(5);
    expect(screen.queryByText('Centre')).toBeNull();
  });

  it('gives a Hub its Centre, and draws no notes it does not show', () => {
    const { now } = mount('concept.hub');
    expect(screen.queryByLabelText('Satellite 1 note')).toBeNull();
    const centre = screen.getByLabelText<HTMLInputElement>('Centre');
    expect(centre.value).toBe('You');
    fireEvent.change(centre, { target: { value: 'Our studio' } });
    fireEvent.blur(centre);
    expect(now().concept!.label).toBe('Our studio');
  });

  it('shows and edits a component’s rows on its use, for every page that shows it', () => {
    const { site, section } = siteWith('concept.pyramid');
    const saved = saveAsComponent(site, section.id, 'Values').site;
    const placed = placeComponent(saved, saved.components![0]!.id, section.pageId, undefined, 'su');
    const use = placed.sections.find((s) => s.id === 'su')!;
    const { site: now } = mount('concept.pyramid', { site: placed, section: use });
    const first = screen.getByLabelText<HTMLInputElement>('Tier 1');
    expect(first.value).toBe('Purpose');
    fireEvent.change(first, { target: { value: 'Why' } });
    fireEvent.blur(first);
    expect(now().components![0]!.concept!.rows[0]!.label).toBe('Why');
    expect(now().sections.find((s) => s.id === 'su')!.concept).toBeUndefined();
  });
});

describe('a Concept Graphic on the canvas', () => {
  it('keeps its place until the drawer is in, then draws its picture with its rows', async () => {
    const { site, section } = siteWith('concept.pyramid');
    const before = renderEditorPage(site, section.pageId).sections.find(
      (s) => s.id === section.id,
    )!;
    expect(before.html).toContain('ls-gx-wait');
    await loadConceptDrawer();
    const after = renderEditorPage(site, section.pageId).sections.find((s) => s.id === section.id)!;
    expect(after.html).toContain('aria-label="Pyramid: Purpose, Values, Goals, Everyday work"');
    expect(after.html).not.toContain('ls-gx-wait');
  });
});
