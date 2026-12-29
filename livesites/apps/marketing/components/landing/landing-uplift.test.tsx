// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TemplateGallery } from '@/components/TemplateGallery';
import { CONNECTED_KINDS } from '@/lib/connected-kinds';
import { LANDING_FAQ } from '@/lib/landing-faq';
import { SITE_DETAILS } from '@/lib/site-details';
import { templateShelves } from '@/lib/template-showcase';
import { ConnectedKinds } from './ConnectedKinds';
import { LandingFaq } from './LandingFaq';
import { SiteDetails } from './SiteDetails';

// docs/specs/019-marketing/marketing-site.md "Brought up to the other apps' standard".
describe('the template showcase', () => {
  it('has a tab per shelf, All selected, and every card in the HTML once', () => {
    const { container } = render(<TemplateGallery />);
    const shelves = templateShelves();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(
      shelves.map((_, i) => String(i === 0)),
    );
    expect(tabs[0]!.textContent).toBe(`All${shelves[0]!.count}`);
    const panel = screen.getByRole('tabpanel');
    expect(panel.getAttribute('data-showcase')).toBe('all');
    expect(container.querySelectorAll('[data-shelves]')).toHaveLength(shelves[0]!.count);
  });

  it('shows a category’s shelf when its tab is pressed, and arrows move along the tabs', () => {
    render(<TemplateGallery />);
    const shelves = templateShelves();
    const tabs = screen.getAllByRole('tab');
    fireEvent.click(tabs[1]!);
    const panel = screen.getByRole('tabpanel');
    expect(panel.getAttribute('data-showcase')).toBe(shelves[1]!.id);
    expect(panel.getAttribute('aria-labelledby')).toBe(`showcase-tab-${shelves[1]!.id}`);
    fireEvent.keyDown(tabs[1]!, { key: 'ArrowLeft' });
    expect(panel.getAttribute('data-showcase')).toBe('all');
    fireEvent.keyDown(tabs[0]!, { key: 'End' });
    expect(panel.getAttribute('data-showcase')).toBe(shelves.at(-1)!.id);
  });
});

describe('the connected kinds band', () => {
  it('shows every kind with its app and its Shows, the art hidden', () => {
    const { container } = render(<ConnectedKinds />);
    const section = screen.getByRole('region', { name: 'Every kind of work, on a page' });
    for (const k of CONNECTED_KINDS) {
      expect(within(section).getByRole('heading', { name: k.name })).toBeTruthy();
      expect(within(section).getByRole('list', { name: `${k.name} shows as` })).toBeTruthy();
    }
    for (const svg of container.querySelectorAll('svg')) {
      expect(svg.getAttribute('aria-hidden')).toBe('true');
    }
  });
});

describe('the site details grid', () => {
  it('shows each detail with its link', () => {
    render(<SiteDetails />);
    for (const d of SITE_DETAILS) {
      expect(screen.getByRole('heading', { name: d.title })).toBeTruthy();
      expect(screen.getByRole('link', { name: d.more }).getAttribute('href')).toBe(d.href);
    }
  });
});

describe('the landing FAQ', () => {
  it('shows the six questions closed, and links to the rest', () => {
    const { container } = render(<LandingFaq />);
    const details = container.querySelectorAll('details');
    expect([...details].map((d) => d.querySelector('summary')?.textContent)).toEqual([
      ...LANDING_FAQ,
    ]);
    expect([...details].some((d) => d.open)).toBe(false);
    expect(screen.getByRole('link', { name: 'Read every question' }).getAttribute('href')).toBe(
      '/faq',
    );
  });
});
