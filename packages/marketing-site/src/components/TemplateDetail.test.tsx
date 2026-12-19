// @vitest-environment jsdom
// The template pages: the hub's chips and sections, and one template's page with its links, words and related tiles.
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { templateGroups, type TemplatePage } from '../lib/template-pages';
import { TemplateDetail } from './TemplateDetail';
import { TemplatesHub } from './TemplatesHub';

const page = (kind: string, cat: string, title = kind): TemplatePage => ({
  kind,
  title,
  line: `The ${kind} line.`,
  categories: [{ id: cat, label: cat.toUpperCase() }],
  copy: { useFor: `For ${kind}.`, usedBy: `People doing ${kind}.` },
});
const PAGES = [
  page('retro', 'meet', 'Retrospective'),
  page('agenda', 'meet'),
  page('swot', 'plan'),
];
const Preview = ({ kind }: { kind: string }) => <svg data-testid="preview" data-kind={kind} />;
const CLOSING = {
  tone: 'violet',
  eyebrow: 'Ready when you are',
  checks: ['Free for everyone', 'No trackers', 'Works offline'],
} as const;

const renderDetail = (comparison?: { href: string; name: string } | null) =>
  render(
    <TemplateDetail
      page={PAGES[0]!}
      related={PAGES.slice(1)}
      product="livething"
      total={3}
      useHref="/new?template=retro&via=Template.Use"
      closingHref="/new?template=retro&via=Template.Closing"
      Preview={Preview}
      steps={['Open it.', 'Change it.', 'Share it.']}
      closingLead="It opens ready to change."
      closing={CLOSING}
      comparison={comparison}
    />,
  );

describe('TemplatesHub', () => {
  it('jumps to each category from a chip and lists each template once, as a link to its page', () => {
    render(
      <TemplatesHub groups={templateGroups(PAGES)} title="3 free templates" lede="All of them." />,
    );
    expect(screen.getByRole('heading', { level: 1, name: '3 free templates' })).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Template categories' });
    const chips = within(nav).getAllByRole('link');
    expect(chips.map((a) => a.getAttribute('href'))).toEqual(['#category-meet', '#category-plan']);
    expect(chips[0]!.textContent).toBe('MEET2');
    const meet = screen.getByRole('region', { name: 'MEET' });
    expect(meet.id).toBe('category-meet');
    expect(within(meet).getByText('2 templates')).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'PLAN' })).getByText('1 template'),
    ).toBeTruthy();
    const retro = screen.getByRole('link', { name: /Retrospective/ });
    expect(retro.getAttribute('href')).toBe('/templates/retro');
    expect(retro.querySelector('img')?.getAttribute('src')).toBe('/templates/retro/preview.svg');
    expect(retro.querySelector('img')?.getAttribute('loading')).toBe('lazy');
  });
});

describe('TemplateDetail', () => {
  it('opens with its category, its name, its line, its picture and Use this template', () => {
    renderDetail();
    expect(screen.getByRole('heading', { level: 1, name: 'Retrospective template' })).toBeTruthy();
    expect(screen.getByText('The retro line.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'MEET' }).getAttribute('href')).toBe(
      '/templates#category-meet',
    );
    expect(screen.getByTestId('preview').getAttribute('data-kind')).toBe('retro');
    const uses = screen.getAllByRole('link', { name: 'Use this template' });
    expect(uses.map((a) => a.getAttribute('href'))).toEqual([
      '/new?template=retro&via=Template.Use',
      '/new?template=retro&via=Template.Closing',
    ]);
    expect(
      screen.getAllByRole('link', { name: 'All templates' }).map((a) => a.getAttribute('href')),
    ).toEqual(['/templates', '/templates']);
    // The hero draws the picture inline; the About tile and the closing band load the one static file, lazily.
    expect(screen.getAllByTestId('preview')).toHaveLength(1);
  });

  it('says what it is for, who uses it and how it works, each beside its picture', () => {
    renderDetail();
    const about = screen.getByRole('region', { name: 'About the Retrospective template' });
    expect(within(about).getByText('About this template')).toBeTruthy();
    expect(within(about).getByText('MEET')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'What it is for' }).nextSibling?.textContent).toBe(
      'For retro.',
    );
    const who = screen.getByRole('heading', { name: 'Who uses it' }).parentElement!;
    expect(who.querySelector('p')?.textContent).toBe('People doing retro.');
    const steps = screen.getByRole('heading', { name: 'How it works' }).nextElementSibling!;
    expect(
      within(steps as HTMLElement)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['01Open it.', '02Change it.', '03Share it.']);
    const peek = about.querySelector('img');
    expect(peek?.getAttribute('src')).toBe('/templates/retro/preview.svg');
    expect(peek?.getAttribute('loading')).toBe('lazy');
    expect(peek?.closest('[aria-hidden]')).toBeTruthy();
  });

  it('drops a tile whose words are missing, and lets its neighbour take the row', () => {
    const render1 = (copy: TemplatePage['copy']) =>
      render(
        <TemplateDetail
          page={{ ...PAGES[0]!, copy }}
          related={[]}
          product="livething"
          total={1}
          useHref="/new"
          closingHref="/new"
          Preview={Preview}
          steps={['a.', 'b.', 'c.']}
          closingLead="Go."
          closing={CLOSING}
        />,
      );
    const { unmount } = render1({ useFor: ' ', usedBy: 'Everyone.' });
    expect(screen.queryByRole('heading', { name: 'What it is for' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Who uses it' }).parentElement!.className).toContain(
      'lg:col-span-6',
    );
    unmount();
    render1({ useFor: 'Planning.', usedBy: '' });
    expect(screen.queryByRole('heading', { name: 'Who uses it' })).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'What it is for' }).parentElement!.className,
    ).toContain('lg:col-span-6');
  });

  it('closes on the product band, split around the template, with its checks', () => {
    renderDetail();
    const band = screen.getByRole('region', { name: 'Start from the Retrospective template' });
    expect(band.id).toBe('template-start');
    expect(within(band).getByText('Ready when you are')).toBeTruthy();
    expect(within(band).getByText('It opens ready to change.')).toBeTruthy();
    expect(
      within(band)
        .getAllByRole('link')
        .map((a) => [a.textContent, a.getAttribute('href')]),
    ).toEqual([
      ['Use this template', '/new?template=retro&via=Template.Closing'],
      ['All templates', '/templates'],
    ]);
    expect(
      within(band)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Free for everyone', 'No trackers', 'Works offline']);
    expect(band.querySelector('img')?.getAttribute('src')).toBe('/templates/retro/preview.svg');
  });

  it('relates other templates as links to their pages, with the hub one press away', () => {
    renderDetail();
    const related = screen.getByRole('region', { name: 'Related templates' });
    expect(
      within(related)
        .getAllByRole('link')
        .map((a) => a.getAttribute('href')),
    ).toEqual(['/templates', '/templates/agenda', '/templates/swot']);
    expect(within(related).getByRole('link', { name: 'All 3 templates' })).toBeTruthy();
  });

  it('links the comparison that fits, and shows none where none does', () => {
    renderDetail({ href: '/alternatives/miro', name: 'Miro' });
    expect(screen.getByRole('link', { name: /Coming from Miro\?/ }).getAttribute('href')).toBe(
      '/alternatives/miro',
    );
    renderDetail(null);
    expect(screen.getAllByRole('link', { name: /Coming from/ })).toHaveLength(1);
  });

  it('shows no related band when there is nothing to relate', () => {
    render(
      <TemplateDetail
        page={{ ...PAGES[0]!, categories: [] }}
        related={[]}
        product="livething"
        total={1}
        useHref="/new"
        closingHref="/new"
        Preview={Preview}
        steps={['a.', 'b.', 'c.']}
        closingLead="Go."
        closing={CLOSING}
      />,
    );
    expect(screen.queryByRole('region', { name: 'Related templates' })).toBeNull();
    expect(screen.getByText('Template')).toBeTruthy();
  });
});
