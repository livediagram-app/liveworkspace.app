// @vitest-environment jsdom
// docs/specs/013-workspace/automations.md "Shortcuts", "The Publish panel": the arrow beside Publish, its two forms,
// the ordinary rules they write, and the line in the foot in every state.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { PublishSheet } from '@/components/publish/PublishSheet';
import {
  acceptStatus,
  bindPublishSite,
  getPublishState,
  openPublish,
  openPublishForm,
  resetPublishStore,
} from '@/components/publish/publish-store';
import { liveStatus } from '@/components/publish/publish-testing';
import { quickDays } from './PublishTimeForm';
import { PublishTimeForm } from './publish-form-panel';
import { PUBLISH, listedRule, rulesWorld } from './shortcut-testing';

const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock('@/lib/telemetry', () => ({ track }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));

// The form is its own chunk; loaded here, on a module load's wait rather than a find's.
beforeAll(() => PublishTimeForm.preload(), 60_000);
beforeEach(() => {
  track.mockClear();
  resetPublishStore();
  vi.stubGlobal(
    'fetch',
    // The status read again, as the panel opens, answers what the test put there.
    vi.fn(async () => new Response(JSON.stringify(getPublishState().status), { status: 200 })),
  );
  bindPublishSite('site-1', { ownerId: 'user-1', shareCode: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SOON = Date.now() + 3 * 86_400_000;
const friday = (over: object = {}) =>
  listedRule({
    id: 'w1',
    name: 'Publish Every Friday',
    trigger: { kind: 'scheduled', every: 'week', days: [5], at: '17:00' },
    steps: [PUBLISH],
    stats: { lastRunAt: 1, nextAt: SOON, runsThisWeek: 0, failuresInARow: 0 },
    ...over,
  });

async function show(
  rules: ReturnType<typeof friday>[] = [],
  status: Partial<PublishStatus> = {},
  world = rulesWorld(rules),
) {
  act(() => acceptStatus('site-1', liveStatus(status)));
  act(() => openPublish());
  render(<>{world.wrap(<PublishSheet siteName="Harbour" onUpgrade={() => {}} />)}</>);
  await act(async () => {});
  return world;
}
const arrow = () => screen.queryByRole('button', { name: 'More Ways to Publish' });
async function choose(name: RegExp) {
  fireEvent.click(arrow()!);
  fireEvent.click(await screen.findByRole('menuitem', { name }));
}

describe('the arrow beside Publish', () => {
  it('leaves Publish one press, and offers later, a schedule and every rule', async () => {
    const world = await show();
    expect(screen.getByRole('button', { name: 'Publish 3 Changes' })).toBeTruthy();
    fireEvent.click(arrow()!);
    const items = (await screen.findAllByRole('menuitem')).map((i) => i.textContent);
    expect(items).toEqual([
      'Publish LaterOnce, on a day you pick',
      'Publish on a ScheduleEvery week, when something is new',
      'AutomationsEvery rule on this site',
    ]);
    fireEvent.click(screen.getByRole('menuitem', { name: /^Automations/ }));
    expect(world.open).toHaveBeenCalledWith({ view: 'rules' });
    expect(getPublishState().open).toBe(false);
  });

  it('is not there before a first publish, on a site taken offline, or for someone who keeps no rules', async () => {
    await show([], { state: 'never', address: null, changes: null });
    expect(arrow()).toBeNull();
    cleanup();
    await show([], { state: 'unpublished' });
    expect(arrow()).toBeNull();
    cleanup();
    act(() => acceptStatus('site-1', liveStatus()));
    render(<PublishSheet siteName="Harbour" onUpgrade={() => {}} />);
    expect(screen.getByRole('button', { name: 'Publish 3 Changes' })).toBeTruthy();
    expect(arrow()).toBeNull();
  });
});

describe('Publish on a Schedule', () => {
  it('is set in two presses, as an ordinary rule in the person’s own time zone', async () => {
    const world = await show();
    await choose(/^Publish on a Schedule/);
    const form = await screen.findByRole('form', { name: 'Publish on a Schedule' });
    expect(within(form).getByText(/goes live together, finished or not/)).toBeTruthy();
    // The panel's own buttons step aside.
    expect(document.activeElement?.textContent).toBe('Publish on a Schedule');
    fireEvent.click(within(form).getByRole('button', { name: 'Set Publish' }));
    expect(await screen.findByText(/^Publishes every Friday at /)).toBeTruthy();
    expect(world.client.create).toHaveBeenCalledExactlyOnceWith(world.access.scope, {
      name: 'Publish Every Friday',
      trigger: { kind: 'scheduled', every: 'week', days: [5], at: '17:00' },
      conditions: [],
      steps: [PUBLISH],
      chain: false,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    expect(world.track).toHaveBeenCalledWith('rule_created');
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'PublishSchedule');
    await waitFor(() => expect(getPublishState().form).toBeNull());
  });

  it('changes the rule it set, keeping its time zone', async () => {
    const world = await show([friday({ timeZone: 'Asia/Tokyo' })]);
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    const form = await screen.findByRole('form', { name: 'Publish on a Schedule' });
    expect(within(form).getByText('Times are Asia/Tokyo.')).toBeTruthy();
    fireEvent.change(within(form).getByRole('combobox', { name: 'Day' }), {
      target: { value: '1' },
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Set Publish' }));
    await waitFor(() => expect(world.client.update).toHaveBeenCalledOnce());
    expect(world.client.update.mock.calls[0]!.slice(1)).toMatchObject([
      'w1',
      { name: 'Publish Every Monday', trigger: { days: [1] }, timeZone: 'Asia/Tokyo' },
      5,
    ]);
    expect(world.client.create).not.toHaveBeenCalled();
  });

  it('says a refusal in the form and stays open', async () => {
    const world = rulesWorld();
    world.client.create.mockRejectedValueOnce(new Error('offline'));
    await show([], {}, world);
    await choose(/^Publish on a Schedule/);
    fireEvent.click(await screen.findByRole('button', { name: 'Set Publish' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Couldn’t save this/);
    expect(getPublishState().form).toBe('schedule');
  });

  it('folds away on Escape before the panel closes', async () => {
    await show();
    act(() => openPublishForm('schedule'));
    await screen.findByRole('form', { name: 'Publish on a Schedule' });
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(getPublishState()).toMatchObject({ form: null, open: true });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(getPublishState().open).toBe(false);
  });
});

describe('Publish Later', () => {
  it('has tomorrow chosen, and sets a rule for that one day', async () => {
    const world = await show();
    await choose(/^Publish Later/);
    const form = await screen.findByRole('form', { name: 'Publish Later' });
    const chips = within(within(form).getByRole('group', { name: 'When' })).getAllByRole('button');
    expect(chips.map((c) => c.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    fireEvent.click(chips[2]!);
    expect(chips[2]!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(form).getByRole('button', { name: 'Set Publish' }));
    await waitFor(() => expect(world.client.create).toHaveBeenCalledOnce());
    expect(world.client.create.mock.calls[0]![1]).toMatchObject({
      trigger: { kind: 'on_date', at: '09:00' },
      steps: [PUBLISH],
    });
  });

  it('refuses a time that has passed, in words', async () => {
    const world = await show();
    await choose(/^Publish Later/);
    const form = await screen.findByRole('form', { name: 'Publish Later' });
    const day = within(form).getByLabelText('Day');
    fireEvent.change(day, { target: { value: '2020-01-01' } });
    fireEvent.blur(day);
    expect((await within(form).findByRole('alert')).textContent).toMatch(/has passed/);
    expect(
      within(form).getByRole<HTMLButtonElement>('button', { name: 'Set Publish' }).disabled,
    ).toBe(true);
    expect(world.client.create).not.toHaveBeenCalled();
  });

  it('sets a day that has gone again rather than leaving one more rule behind', async () => {
    const world = await show([
      listedRule({
        id: 'old',
        name: 'Publish on 1 Jan 2020',
        trigger: { kind: 'on_date', on: '2020-01-01', at: '09:00' },
        steps: [PUBLISH],
      }),
    ]);
    expect(document.querySelector('[data-publish-rules]')).toBeNull();
    await choose(/^Publish Later/);
    fireEvent.click(await screen.findByRole('button', { name: 'Set Publish' }));
    await waitFor(() => expect(world.client.update).toHaveBeenCalledOnce());
    expect(world.rules()).toHaveLength(1);
  });

  it('offers three different days, whatever day it is', () => {
    for (let d = 10; d < 17; d += 1) {
      const quick = quickDays(`2027-01-${d}`);
      expect(new Set(quick.map((q) => q.when.on)).size, `2027-01-${d}`).toBe(3);
    }
  });
});

describe('the line in the foot', () => {
  const card = () => document.querySelector<HTMLElement>('[data-shortcut]')!;
  const buttons = () =>
    within(card())
      .getAllByRole('button')
      .map((b) => b.textContent);

  it('says when it publishes next, and turns off and on again', async () => {
    const world = await show([friday()]);
    expect(card().textContent).toMatch(/^Publishes every Friday at .*Next: .*3 changes waiting\./);
    expect(buttons()).toEqual(['Change', 'Turn Off', 'Open Rule']);
    const off = screen.getByRole('button', { name: 'Turn Off' });
    off.focus();
    fireEvent.click(off);
    expect(await screen.findByText('Off. Nothing goes out by itself.')).toBeTruthy();
    const on = screen.getByRole('button', { name: 'Turn On' });
    // The button pressed has gone: focus is on the one that took its place.
    await waitFor(() => expect(document.activeElement).toBe(on));
    await waitFor(() => expect(on.getAttribute('aria-busy')).toBeNull());
    fireEvent.click(on);
    await screen.findByText(/Next: /);
    expect(world.client.toggle.mock.calls.map((c) => c[2])).toEqual([false, true]);
  });

  it('opens a rule edited into something more, which only the builder changes', async () => {
    const world = await show([friday({ conditions: [{ kind: 'site_unpublished' }] })]);
    expect(buttons()).toEqual(['Turn Off', 'Open Rule']);
    fireEvent.click(screen.getByRole('button', { name: 'Open Rule' }));
    expect(world.open).toHaveBeenCalledWith({ view: 'rule', ruleId: 'w1' });
  });

  it('says a week with nothing new was skipped', async () => {
    const world = rulesWorld([friday()]);
    world.client.runs.mockResolvedValue({
      runs: [
        { result: 'skipped', reason: 'Nothing new to publish', at: Date.now() - 3 * 86_400_000 },
      ],
    });
    await show([], {}, world);
    expect(
      await screen.findByText(/^Last \w+ was skipped: nothing new to publish\.$/),
    ).toBeTruthy();
  });

  it('says why it is paused, and resumes it', async () => {
    const world = await show([friday({ enabled: false, paused: { reason: 'x', at: 1 } })]);
    expect(card().textContent).toMatch(/^Paused after 10 failures in a row/);
    fireEvent.click(screen.getByRole('button', { name: 'See Why' }));
    expect(world.open).toHaveBeenCalledWith({ view: 'runs', ruleId: 'w1' });
    act(() => openPublish());
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await screen.findByText(/Next: /);
    expect(world.client.toggle).toHaveBeenCalledWith(world.access.scope, 'w1', true);
  });

  it('is taken over from an author who can’t edit the site now: saved as this person, then on', async () => {
    const world = await show([
      friday({ enabled: false, paused: { reason: 'Stopped: no access to this site', at: 1 } }),
    ]);
    expect(screen.getByText('Paused: Priya can’t edit this site now')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Take Over Rule' }));
    await screen.findByText(/Next: /);
    expect(world.client.update).toHaveBeenCalledOnce();
    expect(world.track).toHaveBeenCalledWith('rule_taken_over');
  });

  it('says what stopped it and that the live site is as it was', async () => {
    await show([friday()], {
      stopped: {
        at: Date.now() - 60_000,
        ruleId: 'w1',
        rule: 'Publish Every Friday',
        error: 'checks_failed',
        message: '',
        problems: [
          { code: 'link', route: '/menu', message: '2 links on Menu lead nowhere', blocking: true },
        ],
      },
    });
    expect(card().dataset['shortcut']).toBe('stopped');
    expect(card().textContent).toContain(
      '2 links on Menu lead nowhere. The live site is as it was.',
    );
    expect(buttons()).toContain('Change');
  });
});
