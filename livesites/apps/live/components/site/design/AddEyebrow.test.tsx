// @vitest-environment jsdom
// Add Eyebrow in the Design panel (docs/specs/004-interface-design/site-editor.md "Right panel", Add Eyebrow).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Site } from '@livesites/design/site';
import { blankSite, buildSection, extractContent } from '@livesites/templates/site';

const commit = vi.fn<(fn: (s: Site) => Site) => void>();
vi.mock('../useSite', () => ({ useSite: () => ({ commit }) }));
const setSiteEditor = vi.fn<(v: unknown) => void>();
vi.mock('../site-editor-store', () => ({
  setSiteEditor: (v: unknown) => {
    setSiteEditor(v);
  },
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

import { AddEyebrow } from './AddEyebrow';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function siteWith(content: Parameters<typeof buildSection>[1]): { site: Site; id: string } {
  const site = blankSite('Shop');
  const section = { ...buildSection('features.grid', content), pageId: site.pages[0]!.id };
  return { site: { ...site, sections: [...site.sections, section] }, id: section.id };
}

describe('AddEyebrow', () => {
  it('adds an eyebrow before the heading and selects it', () => {
    const { site, id } = siteWith({ heading: 'What we fix' });
    render(<AddEyebrow site={site} sectionId={id} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Eyebrow' }));
    const next = commit.mock.calls[0]![0](site);
    const section = next.sections.find((s) => s.id === id)!;
    expect(extractContent(section.root).eyebrow).toBe('Eyebrow');
    const eyebrow = section.root
      .children!.flatMap((c) => c.children ?? [])
      .find((n) => n.name === 'Eyebrow');
    expect(setSiteEditor).toHaveBeenCalledWith(
      expect.objectContaining({ selection: { sectionId: id, nodeId: eyebrow!.id } }),
    );
  });

  it('offers nothing to a section that has an eyebrow', () => {
    const { site, id } = siteWith({ eyebrow: 'Since 1994', heading: 'What we fix' });
    render(<AddEyebrow site={site} sectionId={id} />);
    expect(screen.queryByRole('button', { name: 'Add Eyebrow' })).toBeNull();
  });
});
