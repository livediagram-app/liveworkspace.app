// @vitest-environment jsdom
// docs/specs/013-workspace/automations.md "Triggers of its own", "Steps of its own", "Conditions of its own": what each
// panel offers from the open site, what it saves, and how a pick the site no longer has, or one still to make, reads.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Site } from '@livesites/design/site';
import type { ItemUiOutline } from '@liveworkspace/automations-ui/item';
import { AutomationsKitProvider } from '@liveworkspace/automations-ui/kit-context';

let site: Site | null = null;
vi.mock('@/components/site/useSite', () => ({ useSite: () => ({ site }) }));

const reads: Record<string, unknown> = {};
vi.mock('@/components/site/connected/connected-store', async (original) => ({
  ...(await original<typeof import('@/components/site/connected/connected-store')>()),
  useConnected: () => reads,
}));

const { siteRefs } = await import('./site-refs');
const { ChangesWaitingPanel, ConnectedChangedPanel, ShowSectionPanel, siteConditionPanel } =
  await import('./website-panels');
const { SITE_AUTOMATIONS_KIT } = await import('./site-kit');

afterEach(cleanup);

const section = (id: string, pageId: string, over: object = {}) => ({
  id,
  pageId,
  kind: 'hero',
  root: { id: `${id}-root`, type: 'section', name: id, props: {} },
  ...over,
});
const article = (itemId: string, name?: string) => ({
  kind: 'articles',
  source: { kind: 'articles', itemId, ...(name ? { name } : {}) },
});
const SITE = {
  pages: [
    { id: 'p1', route: '/', title: 'Home' },
    { id: 'p2', route: '/menu', title: 'Menu' },
    { id: 'p3', route: '/journal/[slug]', title: 'Post' },
  ],
  sections: [
    section('Header', '@header'),
    section('Offer', 'p1'),
    section('News', 'p1', article('a1', 'Journal')),
    section('Dishes', 'p2'),
    section('More', 'p2', article('a1', 'Journal')),
    section('One Post', 'p3', article('a9', 'Other')),
  ],
} as unknown as Site;

const outline = {} as ItemUiOutline;
const rule = { outline, timeZone: 'Europe/London', conditions: 0 };
const action = { outline, invalidPath: null, branch: false, personless: true };

describe('a card that moves', () => {
  const PLAN = {
    pages: [{ id: 'p1', route: '/', title: 'Home' }],
    sections: [
      section('Classes', 'p1', { kind: 'cards', source: { kind: 'cards', itemId: 'plan1' } }),
    ],
  } as unknown as Site;
  const draw = (trigger: Parameters<typeof ConnectedChangedPanel>[0]['trigger']) => {
    site = PLAN;
    reads['Classes'] = {
      kind: 'cards',
      columns: [
        { status: 'open', name: 'Open' },
        { status: 'out', name: 'Sold Out' },
      ],
      slots: { title: 'title' },
      cards: [{ id: 'c1', status: 'open', values: { title: 'Wreath Class' } }],
    };
    const onChange = vi.fn();
    render(<ConnectedChangedPanel {...rule} trigger={trigger} onChange={onChange} />);
    return onChange;
  };
  const options = (name: string) =>
    [...screen.getByRole<HTMLSelectElement>('combobox', { name }).options].map(
      (o) => o.textContent,
    );

  it('picks from the columns and cards the site shows', () => {
    const onChange = draw({ kind: 'connected_changed', moves: { to: 'Sold Out' } });
    expect(options('A Card Moves To')).toEqual(['Any Change', 'Open', 'Sold Out']);
    expect(options('Which Card')).toEqual(['Any Card', 'Wreath Class']);
    fireEvent.change(screen.getByRole('combobox', { name: 'Which Card' }), {
      target: { value: 'c1' },
    });
    expect(onChange).toHaveBeenLastCalledWith({
      kind: 'connected_changed',
      moves: { to: 'Sold Out', card: 'c1', title: 'Wreath Class' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'A Card Moves To' }), {
      target: { value: '' },
    });
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'connected_changed' });
  });

  it('keeps a column and a card the plan no longer has', () => {
    draw({ kind: 'connected_changed', moves: { to: 'Full', card: 'old', title: 'Old Class' } });
    expect(options('A Card Moves To')).toEqual(['Any Change', 'Full', 'Open', 'Sold Out']);
    expect(options('Which Card')[1]).toMatch(/Old Class/);
  });
});

describe('what the open site has', () => {
  it('lists its sections by page and what its written pages show, each once', () => {
    const refs = siteRefs(SITE);
    expect(refs.section.map((s) => `${s.page}: ${s.name}`)).toEqual([
      'Every Page: Header',
      'Home: Offer',
      'Home: News',
      'Menu: Dishes',
      'Menu: More',
      'Post: One Post',
    ]);
    // A page made once for each item is filled by them, as a publish reads it.
    expect(refs.source).toEqual([{ id: 'a1', name: 'Journal', app: 'livedocuments' }]);
    expect(siteRefs(null)).toEqual({ section: [], source: [], form: [] });
  });
});

describe('Connected Content Changed', () => {
  const shown = (trigger: Parameters<typeof ConnectedChangedPanel>[0]['trigger']) => {
    const onChange = vi.fn();
    render(<ConnectedChangedPanel {...rule} trigger={trigger} onChange={onChange} />);
    return { onChange, select: screen.getByRole<HTMLSelectElement>('combobox', { name: 'What' }) };
  };
  it('hears anything the site shows, or one item by its id and name', () => {
    site = SITE;
    const { onChange, select } = shown({ kind: 'connected_changed' });
    expect([...select.options].map((o) => o.textContent)).toEqual([
      'Anything Connected',
      'Journal · livedocuments',
    ]);
    fireEvent.change(select, { target: { value: 'a1' } });
    expect(onChange).toHaveBeenLastCalledWith({
      kind: 'connected_changed',
      source: 'a1',
      name: 'Journal',
    });
    fireEvent.change(select, { target: { value: '*' } });
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'connected_changed' });
  });
  it('keeps one no longer shown until another is picked, and asks where none is', () => {
    site = SITE;
    expect(
      shown({ kind: 'connected_changed', source: 'gone', name: 'Old' }).select.selectedOptions[0]!
        .textContent,
    ).toBe('Old (No Longer Here)');
    cleanup();
    expect(
      shown({ kind: 'connected_changed', source: '' }).select.getAttribute('aria-invalid'),
    ).toBe('true');
  });
  it('says so while the site shows nothing from another app', () => {
    site = { ...SITE, sections: [] };
    shown({ kind: 'connected_changed' });
    expect(screen.getByText(/No page shows anything from another app yet/)).toBeTruthy();
  });
});

describe('Changes Waiting', () => {
  it('sets the days, within their bounds, and the time', () => {
    const onChange = vi.fn();
    render(
      <ChangesWaitingPanel
        {...rule}
        trigger={{ kind: 'changes_waiting', days: 7, at: '09:00' }}
        onChange={onChange}
      />,
    );
    fireEvent.change(screen.getByLabelText('Days'), { target: { value: '400' } });
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'changes_waiting', days: 90, at: '09:00' });
    fireEvent.change(screen.getByRole('combobox', { name: 'At' }), { target: { value: '08:30' } });
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'changes_waiting', days: 7, at: '08:30' });
  });
});

describe('Show or Hide a Section', () => {
  const shown = (step: Parameters<typeof ShowSectionPanel>[0]['action']) => {
    site = SITE;
    const onChange = vi.fn();
    render(
      <AutomationsKitProvider kit={SITE_AUTOMATIONS_KIT}>
        <ShowSectionPanel {...action} action={step} onChange={onChange} />
      </AutomationsKitProvider>,
    );
    return onChange;
  };
  it('picks a section by its page, keeping its name', () => {
    const onChange = shown({ kind: 'show_section', section: '', show: true });
    const select = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Section' });
    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect([...select.querySelectorAll('optgroup')].map((g) => g.label)).toEqual([
      'Every Page',
      'Home',
      'Menu',
      'Post',
    ]);
    fireEvent.change(select, { target: { value: 'Offer' } });
    expect(onChange).toHaveBeenLastCalledWith({
      kind: 'show_section',
      section: 'Offer',
      name: 'Offer',
      show: true,
    });
  });
  it('leaves it off on a device while it shows, and asks nothing of devices while it hides', () => {
    const step = { kind: 'show_section', section: 'Offer', name: 'Offer', show: true } as const;
    const onChange = shown(step);
    fireEvent.click(screen.getByRole('button', { name: 'Phone' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...step, except: ['phone'] });
    cleanup();
    const again = shown({ ...step, except: ['phone'] });
    fireEvent.change(screen.getByRole('combobox', { name: 'Do' }), { target: { value: 'hide' } });
    expect(again).toHaveBeenLastCalledWith({ ...step, show: false });
    cleanup();
    shown({ ...step, show: false });
    expect(screen.queryByRole('button', { name: 'Phone' })).toBeNull();
  });
  it('keeps a deleted section by its name until another is picked', () => {
    shown({ kind: 'show_section', section: 'x', name: 'Sale', show: true });
    expect(screen.getByRole('option', { name: 'Sale (No Longer Here)' })).toBeTruthy();
  });
});

describe('a question about the site', () => {
  it('is asked, or turned round', () => {
    const Panel = siteConditionPanel('Has Problems', 'Has No Problems');
    const onChange = vi.fn();
    render(<Panel {...action} condition={{ kind: 'site_problems' }} onChange={onChange} />);
    const select = screen.getByRole('combobox', { name: 'The Site' });
    fireEvent.change(select, { target: { value: 'not' } });
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'site_problems', not: true });
  });
});
