// @vitest-environment jsdom
// The timed changes in the Publish panel (docs/specs/040-publishing/timed-changes.md "What people see", "Who may do
// what"): the cards and what they press, what waits for a yes, History, and the question asked before covered words go.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BuildSummary, PublishStatus } from '@livesites/api-schema/publish';
import { PublishSheet } from '@/components/publish/PublishSheet';
import {
  acceptStatus,
  bindPublishSite,
  getPublishState,
  openPublish,
  resetPublishStore,
  setCoveredReader,
  startPublish,
} from '@/components/publish/publish-store';
import { liveStatus } from '@/components/publish/publish-testing';
import { listedRule, rulesWorld } from '@/components/shortcuts/shortcut-testing';
import { CoveredDialog } from './CoveredDialog';
import type { Covered } from './covered';
import { ask, change } from './timed-testing';

vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));

const sent: { url: string; method: string; body: unknown }[] = [];
beforeEach(() => {
  sent.length = 0;
  resetPublishStore();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      if (init.method && init.method !== 'GET')
        sent.push({ url, method: init.method, body: JSON.parse(init.body as string) as unknown });
      return Response.json(getPublishState().status);
    }),
  );
  bindPublishSite('site-1', { ownerId: 'user-1', shareCode: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const rule = () =>
  listedRule({
    id: 'r1',
    name: 'Closed for the Holidays',
    trigger: { kind: 'on_date', on: '2026-12-17', at: '09:00' },
    steps: [{ kind: 'show_notice', words: 'We’re closed.' }],
  });
async function show(status: Partial<PublishStatus>, editor = true) {
  const world = rulesWorld([rule()]);
  act(() => acceptStatus('site-1', liveStatus(status)));
  act(() => openPublish());
  const sheet = <PublishSheet siteName="Harbour" onUpgrade={() => {}} />;
  render(<>{editor ? world.wrap(sheet) : sheet}</>);
  await act(async () => {});
  return world;
}

describe('Timed Changes', () => {
  it('stand after Waiting for You and before What Gets Published, and are not drawn with none', async () => {
    await show({ timed: [change()], asks: [ask()] });
    const names = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    const at = (n: string) => names.indexOf(n);
    expect(at('Waiting for You')).toBeGreaterThan(-1);
    expect(at('Waiting for You')).toBeLessThan(at('Timed Changes'));
    expect(at('Timed Changes')).toBeLessThan(at('History') === -1 ? names.length : at('History'));
    expect(screen.getByText(/never take these with them/)).toBeTruthy();
    cleanup();
    resetPublishStore();
    bindPublishSite('site-1', { ownerId: 'user-1', shareCode: null });
    await show({});
    expect(screen.queryByText('Timed Changes')).toBeNull();
    expect(screen.queryByText(/never take these with them/)).toBeNull();
  });

  it('takes one down at once', async () => {
    await show({ timed: [change()] });
    fireEvent.click(screen.getByRole('button', { name: 'Take Down Now' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.url).toContain('/publish/timed/r1/down');
  });

  it('turns off one that is coming, and says another covers the same thing', async () => {
    const world = await show({
      timed: [change({ state: 'coming', overlaps: [{ rule: 'r9', name: 'Winter Hours' }] })],
    });
    expect(screen.getByText(/“Winter Hours” changes the same thing too/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'See Both' }));
    expect(world.open).toHaveBeenCalledWith({ view: 'rules' });
    act(() => openPublish());
    fireEvent.click(screen.getByRole('button', { name: 'Turn Off' }));
    await waitFor(() =>
      expect(world.client.toggle).toHaveBeenCalledWith(expect.anything(), 'r1', false),
    );
  });

  it('is read by someone who may not change the site, with nothing to press', async () => {
    act(() => bindPublishSite('site-1', { ownerId: 'user-1', shareCode: 'c' }, false));
    await show(
      { timed: [change()], can: { publish: false, manage: false, signedIn: true } },
      false,
    );
    expect(screen.getByText(/^Showing now/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Take Down Now' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Preview' })).toBeNull();
  });
});

describe('Waiting for You', () => {
  it('shows what is live and what it would become, and puts live exactly that', async () => {
    await show({ asks: [ask()] });
    expect(screen.getByText('Check these words before visitors see them')).toBeTruthy();
    expect(screen.getByText('Rye today')).toBeTruthy();
    expect(screen.getByText('Sold out')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Put Live' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      url: expect.stringContaining('/timed/asks/a1'),
      body: { say: 'live' },
    });
  });

  it('can be turned down, and put live after all', async () => {
    await show({
      asks: [ask(), ask({ id: 'a2', state: 'unused', saidAt: Date.now(), by: 'Ben' })],
    });
    expect(screen.getByText('Not used by Ben')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Put Live Anyway' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Don’t Use' }));
    await waitFor(() => expect(sent[0]!.body).toEqual({ say: 'no' }));
  });

  it.each([
    ['waiting', 'Live now', 'Would become'],
    ['unused', 'Live now', 'Would become'],
    ['live', 'Before', 'Put live'],
    ['replaced', 'Before', 'Asked for'],
  ] as const)('says what each side is for one that is %s', async (state, was, now) => {
    await show({ asks: [ask({ state, saidAt: Date.now(), by: 'Ben' })] });
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual([was, now]);
  });
});

describe('History', () => {
  const build = (over: Partial<BuildSummary>): BuildSummary => ({
    id: 'b1',
    at: Date.now() - 60_000,
    by: 'Maya Baker',
    kind: 'publish',
    ofBuild: null,
    pages: 3,
    bytes: 1000,
    kept: true,
    speed: [],
    ...over,
  });
  it('names the rule, undoes it from its line, and never offers to roll back to one', async () => {
    const up = build({
      id: 'b2',
      timed: { rule: 'r1', name: 'Closed for the Holidays', did: 'up', what: 'Put up a notice' },
    });
    const history = [up, build({ id: 'b1', at: 1 }), build({ id: 'b0', at: 0 })];
    await show({ timed: [change()], history, liveBuild: up });
    const line = screen.getByText('Closed for the Holidays put up a notice').closest('li')!;
    expect(within(line).getByText(/Rule by Maya Baker/)).toBeTruthy();
    // The site is on the last publish already, under the notice: only the older one is somewhere to go back to.
    expect(screen.getAllByRole('button', { name: /^Roll back to/ })).toHaveLength(1);
    fireEvent.click(
      within(line).getByRole('button', { name: 'Take down Closed for the Holidays' }),
    );
    await waitFor(() => expect(sent[0]!.url).toContain('/timed/r1/down'));
  });
});

describe('These Words Are Covered', () => {
  const covered: Covered = {
    key: 's1/t1/text',
    rule: 'r1',
    ruleName: 'Closed for the Holidays',
    name: 'Words',
    until: Date.parse('2027-01-02T07:00:00Z'),
    timeZone: 'Europe/London',
    before: 'Tuesday to Sunday',
    showing: 'Closed',
    yours: 'Wednesday to Sunday',
  };

  it('is asked before the publish goes, and not for one with nothing covered', async () => {
    act(() => acceptStatus('site-1', liveStatus()));
    const stop = setCoveredReader(() => [covered]);
    await act(() => startPublish());
    expect(getPublishState().covering).toMatchObject({ parts: [covered] });
    expect(sent).toEqual([]);
    await act(() => startPublish(undefined, { mine: ['s1/t1/text'] }));
    expect(sent[0]!.body).toEqual({ mine: ['s1/t1/text'] });
    expect(getPublishState().covering).toBeNull();
    stop();
    await act(() => startPublish());
    expect(sent[1]!.body).toEqual({});
  });

  it('asks once for each part, theirs waiting underneath unless they say now', () => {
    const onPublish = vi.fn();
    render(
      <CoveredDialog
        parts={[covered, { ...covered, key: 'b', yours: 'Second' }]}
        onPublish={onPublish}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText('Wednesday to Sunday')).toBeTruthy();
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: /Show Mine When It Comes Down/ }).checked,
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('radio', { name: /Show Mine Now/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    expect(onPublish).toHaveBeenCalledWith(['b']);
  });
});
