// @vitest-environment jsdom
// docs/specs/013-workspace/automations.md "Shortcuts", "Connected content": the switch in a connected section's From
// and in Connect Content.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  acceptStatus,
  bindPublishSite,
  resetPublishStore,
} from '@/components/publish/publish-store';
import { liveStatus } from '@/components/publish/publish-testing';
import { RepublishChoice, RepublishRow } from './RepublishSwitch';
import { applyRepublish } from './republish';
import { PUBLISH, listedRule, rulesWorld } from './shortcut-testing';

vi.mock('@/lib/telemetry', () => ({ track: () => {} }));

beforeEach(() => {
  resetPublishStore();
  bindPublishSite('site-1', { ownerId: 'user-1', shareCode: null });
  acceptStatus('site-1', liveStatus());
});
afterEach(cleanup);

const source = { id: 'a1', name: 'Journal' };
const about = (over: object = {}) =>
  listedRule({
    trigger: { kind: 'connected_changed', source: 'a1', name: 'Journal' },
    steps: [PUBLISH],
    ...over,
  });
const toggle = () => screen.queryByRole('switch', { name: 'Republish When This Changes' });

describe('in a connected section’s From', () => {
  async function shown(rules: ReturnType<typeof about>[] = []) {
    const world = rulesWorld(rules);
    render(<>{world.wrap(<RepublishRow source={source} />)}</>);
    await act(async () => {});
    return world;
  }

  it('is one press on, saying what it sends, and one press off', async () => {
    const world = await shown();
    expect(screen.getByText(/Edits close together make one publish/)).toBeTruthy();
    expect(screen.getByText(/It sends your other waiting changes too/)).toBeTruthy();
    fireEvent.click(toggle()!);
    expect(await screen.findByText('Republishes when this changes')).toBeTruthy();
    expect(world.rules()).toMatchObject([
      {
        name: 'Republish When Journal Changes',
        trigger: { kind: 'connected_changed', source: 'a1', name: 'Journal' },
        steps: [PUBLISH],
        enabled: true,
      },
    ]);
    // Held until the save has settled; then it is pressable again.
    await waitFor(() => expect(toggle()!.getAttribute('aria-busy')).toBeNull());
    fireEvent.click(toggle()!);
    await screen.findByText(/Edits close together/);
    // Off, not gone: it is still listed in Automations.
    expect(world.rules()).toMatchObject([{ enabled: false }]);
  });

  it('says when it last published, and after how many edits', async () => {
    acceptStatus(
      'site-1',
      liveStatus({
        republished: { at: Date.now() - 1000, source: 'a1', name: 'Journal', edits: 2 },
      }),
    );
    await shown([about()]);
    expect(screen.getByText(/^Last: today at .*, after 2 edits to Journal\.$/)).toBeTruthy();
  });

  it('offers Publish Now when it was stopped', async () => {
    acceptStatus(
      'site-1',
      liveStatus({
        stopped: [
          {
            at: Date.now(),
            ruleId: 'r1',
            rule: 'x',
            error: 'checks_failed',
            message: 'livedocuments didn’t answer',
            problems: [],
          },
        ],
      }),
    );
    await shown([about()]);
    expect(
      screen.getByText('livedocuments didn’t answer. The live site is as it was.'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publish Now' })).toBeTruthy();
  });

  it('leaves a rule about anything connected to the builder', async () => {
    const world = await shown([about({ trigger: { kind: 'connected_changed' } })]);
    expect(toggle()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open Rule' }));
    expect(world.open).toHaveBeenCalledWith({ view: 'rule', ruleId: 'r1' });
  });

  it('draws nothing for someone who keeps no rules', () => {
    const { container } = render(<RepublishRow source={source} />);
    expect(container.textContent).toBe('');
  });
});

describe('in Connect Content', () => {
  it('shows what is set, and only asks: Connect writes it', async () => {
    const world = rulesWorld([about()]);
    const onChange = vi.fn();
    render(
      <>
        {world.wrap(
          <RepublishChoice source={source} was={null} value={null} onChange={onChange} />,
        )}
      </>,
    );
    await act(async () => {});
    expect(toggle()!.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(toggle()!);
    expect(onChange).toHaveBeenCalledWith(false);
    expect(world.client.toggle).not.toHaveBeenCalled();
    await act(() => applyRepublish(world.access, { source, left: null, want: false }));
    expect(world.rules()).toMatchObject([{ enabled: false }]);
  });

  it('moves the rule with the section to its new source', async () => {
    const world = rulesWorld([
      about({ trigger: { kind: 'connected_changed', source: 'a0', name: 'Old' }, name: 'Mine' }),
    ]);
    await applyRepublish(world.access, { source, left: { id: 'a0', name: 'Old' }, want: null });
    expect(world.rules()).toMatchObject([
      { id: 'r1', name: 'Mine', trigger: { source: 'a1', name: 'Journal' } },
    ]);
  });
});
