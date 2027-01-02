// @vitest-environment jsdom
// Closed for the Holidays and Change Part of a Page (docs/specs/040-publishing/timed-changes.md "Closed for the
// Holidays"): set up in one window, its words following its dates, what it checks, and the one ordinary rule it writes.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSiteTheme, type Site } from '@livesites/design/site';
import type { TimedForm } from '@livesites/design/automations';
import {
  acceptStatus,
  bindPublishSite,
  resetPublishStore,
} from '@/components/publish/publish-store';
import { liveStatus } from '@/components/publish/publish-testing';
import { useShortcutRules } from '@/components/shortcuts/use-shortcut-rules';
import { rulesWorld } from '@/components/shortcuts/shortcut-testing';
import { TimedWindow } from './TimedWindow';

vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
beforeEach(() => {
  resetPublishStore();
  bindPublishSite('site-1', { ownerId: 'user-1', shareCode: null });
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: true,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({})),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const site = (hours = true): Site => ({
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
          { id: 't1', type: 'text', props: { text: hours ? 'Tuesday to Sunday' : 'Slow bread' } },
          { id: 'b1', type: 'button', props: { text: 'Book Now' } },
        ],
      },
    },
  ],
});

function Host(props: {
  kind: 'holidays' | 'part';
  site: Site;
  start?: Partial<TimedForm>;
  onClose: () => void;
}) {
  const shortcut = useShortcutRules();
  return shortcut?.status === 'ready' ? <TimedWindow {...props} shortcut={shortcut} /> : null;
}
async function open(
  kind: 'holidays' | 'part' = 'holidays',
  on = site(),
  start?: Partial<TimedForm>,
) {
  const world = rulesWorld();
  const onClose = vi.fn();
  act(() => acceptStatus('site-1', liveStatus({ changes: 4 })));
  render(
    <>
      {world.wrap(<Host kind={kind} site={on} onClose={onClose} {...(start ? { start } : {})} />)}
    </>,
  );
  await screen.findByRole('dialog');
  return { world, onClose };
}
const words = () => screen.getByLabelText<HTMLTextAreaElement>('What It Says');

describe('Closed for the Holidays', () => {
  it('is set up in one go: a notice, the hours, both dates, every year', async () => {
    const { world, onClose } = await open();
    expect(screen.getByText(/Your 4 unpublished edits stay with you/)).toBeTruthy();
    expect(screen.getByText(/Uses 2 automation runs a year/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Opening Hours/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Turn On' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(world.rules()).toHaveLength(1);
    expect(world.rules()[0]).toMatchObject({
      name: 'Closed for the Holidays',
      enabled: true,
      trigger: { kind: 'on_date', yearly: true, until: { at: '09:00' } },
      steps: [
        {
          kind: 'show_notice',
          words: expect.stringMatching(/^We’re closed from .* and open again on /),
        },
        { kind: 'change_part', section: 's1', node: 't1', text: 'Closed for the holidays' },
      ],
    });
  });

  it('writes its words from the dates until someone types their own', async () => {
    await open();
    fireEvent.change(screen.getByLabelText('Goes Up'), { target: { value: '2098-12-17' } });
    fireEvent.change(screen.getByLabelText('Comes Down'), { target: { value: '2099-01-02' } });
    expect(words().value).toBe('We’re closed from 17 December and open again on 2 January.');
    fireEvent.change(words(), { target: { value: 'Back soon' } });
    fireEvent.change(screen.getByLabelText('Comes Down'), { target: { value: '2099-01-05' } });
    expect(words().value).toBe('Back soon');
  });

  it('offers opening hours only where the page has some', async () => {
    await open('holidays', site(false));
    expect(screen.queryByRole('button', { name: /^Opening Hours/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^A Button or Another Part/ })).toBeTruthy();
  });

  it('warns of words that will be wrong next year, and only for one that comes every year', async () => {
    await open();
    fireEvent.change(words(), { target: { value: 'Back on Friday' } });
    expect(screen.getByText('This says “Friday”. That will be wrong next year.')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Every Year' }));
    expect(screen.queryByText(/wrong next year/)).toBeNull();
  });

  it('can’t be turned on with an end before its start, or with nothing to say', async () => {
    await open();
    fireEvent.change(screen.getByLabelText('Goes Up'), { target: { value: '2099-02-01' } });
    fireEvent.change(screen.getByLabelText('Comes Down'), { target: { value: '2099-01-02' } });
    expect(screen.getByText('Pick a date after it goes up.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Turn On' }).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Comes Down'), { target: { value: '2099-03-02' } });
    fireEvent.change(words(), { target: { value: '  ' } });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Turn On' }).disabled).toBe(true);
  });

  it('opens on what Describe a Rule drafted', async () => {
    await open('holidays', site(), {
      from: { on: '2098-12-24', at: '09:00' },
      until: { on: '2098-12-27', at: '09:00' },
      notice: { words: 'Merry Christmas' },
    });
    expect(words().value).toBe('Merry Christmas');
    expect(screen.getByLabelText<HTMLInputElement>('Goes Up').value).toContain('2098');
  });

  it('stays open, and says why, when the rule can’t be saved', async () => {
    const { world, onClose } = await open();
    world.client.create.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByRole('button', { name: 'Turn On' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Couldn’t save this/);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Change Part of a Page', () => {
  it('holds the page choice to a narrow column, so the picking words keep the bar', async () => {
    const two = site();
    two.pages.push({ id: 'menu', route: '/menu', title: 'Menu' });
    await open('part', two);
    expect(screen.getByLabelText('Page').closest('div')!.className).toBe('w-36 shrink-0');
  });

  it('starts a picked part’s words with all of them, not the short name it goes by', async () => {
    const long =
      'We bake sourdough, cardamom buns and pastries every morning in the wood-fired oven.';
    const on = site();
    on.sections[0]!.root.children![0]!.props.text = long;
    await open('part', on);
    fireEvent.change(screen.getByLabelText('Pick From a List'), { target: { value: '0' } });
    expect((await screen.findByLabelText<HTMLTextAreaElement>('Words')).value).toBe(long);
  });

  it('lets Tab into the page only while picking, and takes the keyboard back after', async () => {
    await open('part');
    const page = document.querySelector<HTMLIFrameElement>('[data-timed-page]')!;
    expect(page.tabIndex).toBe(0);
    page.focus();
    fireEvent.change(screen.getByLabelText('Pick From a List'), { target: { value: '1' } });
    await screen.findByText('Button · Book Now');
    expect(page.tabIndex).toBe(-1);
    expect(document.activeElement!.contains(screen.getByText('Button · Book Now'))).toBe(true);
  });

  it('starts with nothing picked, takes a pick from the list, and changes only that', async () => {
    const { world, onClose } = await open('part');
    expect(screen.getByText('Nothing Picked Yet')).toBeTruthy();
    expect(screen.getByText(/Press the words, picture or button/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Pick From a List'), { target: { value: '1' } });
    expect(await screen.findByText('Button · Book Now')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Words'), { target: { value: 'Sold Out' } });
    fireEvent.click(screen.getByRole('button', { name: 'Turn On' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(world.rules()[0]!.steps).toEqual([
      {
        kind: 'change_part',
        section: 's1',
        node: 'b1',
        name: 'Button · Book Now',
        text: 'Sold Out',
      },
    ]);
    expect(world.rules()[0]!.trigger['yearly']).toBeUndefined();
  });
});

describe('opened from a ready-made rule', () => {
  const SUMMER = {
    from: { on: '2098-06-01', at: '00:00' },
    until: { on: '2098-09-01', at: '00:00' },
    yearly: true,
    notice: null,
    parts: [],
  } as const satisfies Partial<TimedForm>;

  function Ready({ on, over }: { on: Site; over: Partial<Parameters<typeof TimedWindow>[0]> }) {
    const shortcut = useShortcutRules();
    return shortcut?.status === 'ready' ? (
      <TimedWindow kind="part" site={on} shortcut={shortcut} onClose={() => {}} {...over} />
    ) : null;
  }
  async function ready(over: Partial<Parameters<typeof TimedWindow>[0]>, on = site()) {
    const world = rulesWorld();
    render(<>{world.wrap(<Ready on={on} over={over} />)}</>);
    await screen.findByRole('dialog');
    return world;
  }

  it('Summer Opening Hours starts on the page’s own hours, under its name', async () => {
    const world = await ready({
      name: 'Summer Opening Hours',
      start: SUMMER,
      newHours: 'Every day until 8',
    });
    expect(screen.getByRole('dialog', { name: 'Summer Opening Hours' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Turn On' }));
    await waitFor(() => expect(world.rules()).toHaveLength(1));
    expect(world.rules()[0]).toMatchObject({
      name: 'Summer Opening Hours',
      trigger: { on: '2098-06-01', yearly: true },
      steps: [{ kind: 'change_part', section: 's1', node: 't1', text: 'Every day until 8' }],
    });
  });

  it('goes on to the builder as the rule it is so far', async () => {
    const world = await ready({
      name: 'Summer Opening Hours',
      start: SUMMER,
      newHours: 'Every day until 8',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Open in Builder' }));
    expect(world.open).toHaveBeenCalledWith(
      expect.objectContaining({
        view: 'rule',
        ruleId: null,
        kept: expect.objectContaining({
          body: expect.objectContaining({ name: 'Summer Opening Hours' }),
        }),
      }),
    );
    expect(world.client.create).not.toHaveBeenCalled();
  });

  it('a sale keeps its own words when the dates move, and can show a hidden section', async () => {
    const on = site();
    on.sections[0]!.root.props = { hidden: true };
    const world = await ready(
      {
        kind: 'holidays',
        name: 'Sale or Offer',
        start: { ...SUMMER, yearly: false, notice: { words: 'Ten percent off' } },
      },
      on,
    );
    fireEvent.change(screen.getByLabelText('Comes Down'), { target: { value: '2098-09-05' } });
    expect(words().value).toBe('Ten percent off');
    fireEvent.change(screen.getByLabelText('Show a Hidden Section'), { target: { value: 's1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Turn On' }));
    await waitFor(() => expect(world.rules()).toHaveLength(1));
    expect(world.rules()[0]!.steps).toMatchObject([
      { kind: 'show_notice', words: 'Ten percent off' },
      { kind: 'show_section', section: 's1', show: true, live: true },
    ]);
  });

  it('offers no hidden section where there is none, and no builder to one not from a template', async () => {
    await ready({ kind: 'holidays' });
    expect(screen.queryByLabelText('Show a Hidden Section')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open in Builder' })).toBeNull();
  });
});
