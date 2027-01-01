// @vitest-environment jsdom
// docs/specs/013-workspace/automations.md "Shortcuts", "Show Between Dates": the window, the rule it writes, what
// happens to the section as the dates are set and removed, and the card afterwards.
import { useEffect, useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSite, buildSection } from '@livesites/templates/site';
import { insertSection, sectionHidden, setSectionShown, type Site } from '@livesites/design/site';
import { resetPublishStore } from '@/components/publish/publish-store';
import { SectionDates, datesProblem } from './SectionDates';
import { listedRule, rulesWorld } from './shortcut-testing';

vi.mock('@/lib/telemetry', () => ({ track: () => {} }));

beforeEach(() => {
  resetPublishStore();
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

const section = buildSection('hero.split');
const start = () => {
  const site = blankSite('Harbour');
  return insertSection(site, site.pages[0]!.id, section);
};
let site: Site;
function Host({ first }: { first: Site }) {
  const [now, setNow] = useState(first);
  // The site as it is now, for what a test asks of it.
  useEffect(() => {
    site = now;
  }, [now]);
  return (
    <SectionDates
      site={now}
      section={now.sections.find((s) => s.id === section.id)!}
      commit={(fn) => setNow(fn)}
    />
  );
}
const hidden = () =>
  sectionHidden(
    site,
    site.sections.find((s) => s.id === section.id)!,
  );

async function shown(world = rulesWorld(), first = start()) {
  render(<>{world.wrap(<Host first={first} />)}</>);
  await act(async () => {});
  return world;
}
const dated = (over: object = {}) =>
  listedRule({
    trigger: {
      kind: 'on_date',
      on: '2099-01-14',
      at: '09:00',
      until: { on: '2099-02-14', at: '09:00' },
    },
    steps: [{ kind: 'show_section', section: section.id, show: true }, { kind: 'publish_site' }],
    stats: {
      lastRunAt: null,
      nextAt: Date.UTC(2099, 0, 14, 9),
      runsThisWeek: 0,
      failuresInARow: 0,
    },
    ...over,
  });

describe('Show Between Dates', () => {
  it('is set in two presses: one rule for both days, and the section hidden until the first', async () => {
    const world = await shown();
    fireEvent.click(screen.getByRole('switch', { name: 'Show Between Dates' }));
    expect(await screen.findByText('Showing for 31 days')).toBeTruthy();
    expect(screen.getByText(/Only this section goes live on both days/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Set Dates' }));
    await waitFor(() => expect(hidden()).toBe(true));
    const [rule] = world.rules();
    expect(rule).toMatchObject({
      trigger: { kind: 'on_date', at: '09:00', until: { at: '09:00' } },
      steps: [{ kind: 'show_section', section: section.id, show: true, live: true }],
      enabled: true,
    });
    // It goes live by itself: nothing else of the site is published with it.
    expect(rule!.steps).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Set Dates' })).toBeNull();
    // The switch has gone: focus is on the card that took its place.
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: /^(Change|Set New Dates)$/ }),
      ),
    );
  });

  it('keeps it off on a device it was switched off on by itself', async () => {
    const off = setSectionShown(start(), section.id, true, ['phone']);
    const world = await shown(rulesWorld(), off);
    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(await screen.findByRole('button', { name: 'Set Dates' }));
    await waitFor(() => expect(world.rules()).toHaveLength(1));
    expect(world.rules()[0]!.steps[0]).toMatchObject({ except: ['phone'] });
  });

  it('moves focus into the window, and Escape hands it back to the switch', async () => {
    await shown();
    const control = screen.getByRole('switch', { name: 'Show Between Dates' });
    control.focus();
    fireEvent.click(control);
    const dialog = await screen.findByRole('dialog', { name: 'Show Between Dates' });
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    expect(
      screen.getByText(/It is hidden outside these dates\. Visitors stop seeing it/),
    ).toBeTruthy();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(control);
  });

  it('says what dates that are off would do, and never turns on ones that have gone', async () => {
    await shown(rulesWorld([dated({ enabled: false })]));
    expect(screen.getByText(/^Off: would show /)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Turn On' })).toBeTruthy();
    cleanup();
    // Its first day gone with the section still hidden: on again, it would only come down.
    const started = {
      kind: 'on_date',
      on: '2020-01-14',
      at: '09:00',
      until: { on: '2099-02-14', at: '09:00' },
    };
    await shown(
      rulesWorld([
        dated({
          enabled: false,
          trigger: started,
          paused: { reason: 'Stopped: no access to this site', at: 1 },
        }),
      ]),
      setSectionShown(start(), section.id, false),
    );
    expect(screen.getByText(/^Set to show /)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Take Over Rule' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Set New Dates' })).toBeTruthy();
  });

  it('may have no end', async () => {
    const world = await shown();
    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(await screen.findByRole('button', { name: 'Clear Until' }));
    expect(await screen.findByText('Showing with no end')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Set Dates' }));
    await waitFor(() => expect(world.rules()).toHaveLength(1));
    expect(world.rules()[0]!.trigger['until']).toBeUndefined();
  });

  it('writes nothing on Cancel, or when the save is refused', async () => {
    const world = await shown();
    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(world.client.create).not.toHaveBeenCalled();
    world.client.create.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(await screen.findByRole('button', { name: 'Set Dates' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Couldn’t save this/);
    expect(hidden()).toBe(false);
  });

  it('afterwards says both days, and Remove Dates leaves the section as it stands', async () => {
    const world = await shown(rulesWorld([dated()]), setSectionShown(start(), section.id, false));
    expect(screen.getByText(/^Shows .* to /)).toBeTruthy();
    expect(screen.getByText(/^Goes up .*The site publishes both times\.$/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Dates' }));
    const back = await screen.findByRole('switch', { name: 'Show Between Dates' });
    await waitFor(() => expect(document.activeElement).toBe(back));
    expect(world.rules()).toEqual([]);
    expect(hidden()).toBe(true);
  });

  it('keeps a rule made before it could go live by itself as it was', async () => {
    const world = await shown(rulesWorld([dated()]), setSectionShown(start(), section.id, false));
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    expect(await screen.findByText(/The site publishes on both days/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Set Dates' }));
    await waitFor(() => expect(world.client.update).toHaveBeenCalled());
    expect(world.rules()[0]!.steps.map((x) => x.kind)).toEqual(['show_section', 'publish_site']);
    expect(world.rules()[0]!.steps[0]).not.toHaveProperty('live');
  });

  it('says dates that have gone, and offers new ones', async () => {
    await shown(rulesWorld([dated({ stats: { nextAt: null } })]));
    expect(screen.getByText(/Those dates have passed/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Set New Dates' })).toBeTruthy();
  });

  it('checks the dates in words', () => {
    const now = Date.UTC(2027, 0, 11, 12);
    const day = (on: string, at = '09:00') => ({ on, at });
    expect(datesProblem({ from: day('2027-01-14'), until: day('2027-01-13') }, 'UTC', now)).toMatch(
      /end comes before/,
    );
    expect(datesProblem({ from: day('2027-01-01'), until: null }, 'UTC', now)).toMatch(/passed/);
    // Up already, with an end to come.
    expect(
      datesProblem({ from: day('2027-01-01'), until: day('2027-01-20') }, 'UTC', now),
    ).toBeNull();
  });
});
