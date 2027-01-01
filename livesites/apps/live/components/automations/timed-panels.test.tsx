// @vitest-environment jsdom
// docs/specs/040-publishing/timed-changes.md "What a rule may change", "Words from outside": the panels of Show a
// Notice, Change Part of a Page and Put It Back: what each saves, and asking a person locked on for outside words.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSiteTheme, type Site } from '@livesites/design/site';
import type { ItemUiOutline } from '@liveworkspace/automations-ui/item';
import { AutomationsKitProvider } from '@liveworkspace/automations-ui/kit-context';
import { listedRule, rulesWorld } from '@/components/shortcuts/shortcut-testing';
import { SITE_AUTOMATIONS_KIT } from './site-kit';
import { ChangePartPanel, PutBackPanel, ShowNoticePanel } from './timed-panels';

const SITE: Site = {
  v: 1,
  settings: { name: 'Bakery' },
  theme: defaultSiteTheme(),
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections: [
    {
      id: 's1',
      pageId: 'home',
      kind: 'text',
      root: {
        id: 'r1',
        type: 'section',
        props: {},
        children: [
          { id: 't1', type: 'text', props: { text: 'Tuesday to Sunday' } },
          { id: 'b1', type: 'button', props: { text: 'Book Now' } },
        ],
      },
    },
  ],
};
vi.mock('@/components/site/useSite', () => ({ useSite: () => ({ site: SITE }) }));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
beforeEach(() => {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: true,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const over = {
  outline: {} as ItemUiOutline,
  invalidPath: null,
  branch: false,
  personless: true,
};
const draw = (node: React.ReactNode) =>
  render(<AutomationsKitProvider kit={SITE_AUTOMATIONS_KIT}>{node}</AutomationsKitProvider>);
const asks = () => screen.getByRole<HTMLInputElement>('switch', { name: /Ask a Person First/ });

describe('Show a Notice', () => {
  const shown = (words: string, more: object = {}) => {
    const onChange = vi.fn();
    const action = { kind: 'show_notice' as const, words, ...more };
    draw(<ShowNoticePanel {...over} action={action} onChange={onChange} />);
    return onChange;
  };

  it('takes a link, and lets it go again', () => {
    const onChange = shown('Closed');
    fireEvent.click(screen.getByRole('switch', { name: 'Add a Link' }));
    expect(onChange).toHaveBeenLastCalledWith({
      kind: 'show_notice',
      words: 'Closed',
      link: { words: 'Find Out More', to: { kind: 'page', pageId: 'home' } },
    });
    cleanup();
    const off = shown('Closed', { link: { words: 'Go', to: { kind: 'page', pageId: 'home' } } });
    fireEvent.click(screen.getByRole('switch', { name: 'Add a Link' }));
    expect(off).toHaveBeenLastCalledWith({ kind: 'show_notice', words: 'Closed' });
  });

  it('may ask first for its author’s own words', () => {
    const onChange = shown('Closed');
    expect(asks().getAttribute('aria-checked')).toBe('false');
    fireEvent.click(asks());
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'show_notice', words: 'Closed', ask: true });
  });

  it('always asks for words from outside, and says why', () => {
    const onChange = shown('{{card.title}} is sold out');
    expect(asks().getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText(/these words come from outside the site/)).toBeTruthy();
    fireEvent.click(asks());
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Change Part of a Page', () => {
  const shown = (action: object) => {
    const onChange = vi.fn();
    draw(<ChangePartPanel {...over} action={action as never} onChange={onChange} />);
    return onChange;
  };

  it('starts with nothing picked, and takes a pick from the page’s list', async () => {
    const onChange = shown({ kind: 'change_part', section: '', node: '', text: 'Sold Out' });
    expect(screen.getByText('Nothing Picked Yet')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Press It on the Page' }));
    await screen.findByRole('dialog');
    fireEvent.change(screen.getByLabelText('Pick From a List'), { target: { value: '1' } });
    expect(onChange).toHaveBeenLastCalledWith({
      kind: 'change_part',
      section: 's1',
      node: 'b1',
      name: 'Button · Book Now',
      text: 'Sold Out',
    });
    await act(async () => {});
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says so when its part was deleted, and offers another', () => {
    shown({ kind: 'change_part', section: 'gone', node: 'x', name: 'Words · Hours', text: 'A' });
    expect(screen.getByRole('status').textContent).toBe('That part is gone.');
    expect(screen.getByRole('button', { name: 'Pick Another' })).toBeTruthy();
  });
});

it('Put It Back lists the rules that change the site, and keeps one that is gone', async () => {
  const world = rulesWorld([
    listedRule({
      id: 'r1',
      name: 'Closed',
      trigger: { kind: 'manual' },
      steps: [{ kind: 'show_notice', words: 'Closed' }],
    }),
    listedRule({
      id: 'r2',
      name: 'Publish',
      trigger: { kind: 'manual' },
      steps: [{ kind: 'publish_site' }],
    }),
  ]);
  const onChange = vi.fn();
  draw(
    world.wrap(
      <PutBackPanel
        {...over}
        action={{ kind: 'put_back', change: 'old', name: 'Sale' }}
        onChange={onChange}
      />,
    ),
  );
  await screen.findByRole('option', { name: 'Closed' });
  const select = screen.getByRole<HTMLSelectElement>('combobox', { name: 'What to Put Back' });
  expect([...select.options].map((o) => o.textContent)).toEqual([
    'What This Rule Put Up',
    'Sale (No Longer Here)',
    'Closed',
  ]);
  fireEvent.change(select, { target: { value: 'r1' } });
  expect(onChange).toHaveBeenLastCalledWith({ kind: 'put_back', change: 'r1', name: 'Closed' });
  fireEvent.change(select, { target: { value: '*' } });
  expect(onChange).toHaveBeenLastCalledWith({ kind: 'put_back' });
});
