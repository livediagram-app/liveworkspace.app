// What every catalogue is written with (each product's docs/specs/007-editor/user-preferences.md). Each editor runs
// settings-catalogue-suite over its whole catalogue; these are the builders and the offer on their own.

import { describe, expect, it } from 'vitest';
import {
  emailSwitch,
  offByDefault,
  offeredSettings,
  onByDefault,
  panelSwitch,
  settingsPath,
  tourSwitch,
  UI_SCALE_SLIDER,
  workbenchSettings,
} from './settings-row-kit';

describe('a switch', () => {
  it('on by default is off only once stored off, and off by default the other way round', () => {
    const on = onByDefault('grid');
    const off = offByDefault('grid');
    expect([{}, { grid: true }, { grid: false }].map(on.read)).toEqual([true, true, false]);
    expect([{}, { grid: true }, { grid: false }].map(off.read)).toEqual([false, true, false]);
    expect(on.write({ grid: true, other: 1 }, false)).toEqual({ grid: false, other: 1 });
  });

  it('for an email is offered only signed in, where email is sent', () => {
    const row = emailSwitch('notify', { label: 'Notify' });
    expect(row).toMatchObject({ kind: 'toggle', key: 'notify', section: 'Email', label: 'Notify' });
    expect(row.available({ emailEnabled: true, signedIn: true })).toBe(true);
    expect(row.available({ emailEnabled: false, signedIn: true })).toBe(false);
    expect(row.available({ emailEnabled: true, signedIn: false })).toBe(false);
  });

  it('for a tour asks the opposite of what it stores', () => {
    const row = tourSwitch('tourSeen', { label: 'Tour' }, 'Offer Again');
    expect(row.section).toBe('Offer Again');
    expect([{}, { tourSeen: true }].map(row.read)).toEqual([true, false]);
    expect(row.write({}, true)).toEqual({ tourSeen: false });
    expect(tourSwitch('tourSeen', {}, undefined).section).toBeUndefined();
  });
});

it('reads a UI scale as a percentage', () => {
  expect(UI_SCALE_SLIDER.format(1.25)).toBe('125%');
});

describe('what is offered', () => {
  const panels = {
    id: 'panels',
    label: 'Panels',
    rows: [
      { ...panelSwitch('map', { label: 'Map' }) },
      { kind: 'choice', key: 'mapSize', parent: 'map' },
      { ...panelSwitch('built', { label: 'Built' }), nestedWhileOff: true },
      { kind: 'choice', key: 'builtSpeed', parent: 'built' },
      { kind: 'choice', key: 'stray', parent: 'nobody' },
    ],
  };
  const keys = (preferences?: object) =>
    offeredSettings([panels], { preferences } as never).flatMap((c) => c.rows.map((r) => r.key));

  it('nests a row under its switch while that is on, or while it says it stays', () => {
    expect(keys()).toHaveLength(5);
    expect(keys({})).toHaveLength(5);
    expect(keys({ map: false, built: false })).toEqual(['map', 'built', 'builtSpeed', 'stray']);
  });

  it('drops a row that does not apply, and a category left with none', () => {
    const account = {
      id: 'account',
      label: 'Account',
      rows: [emailSwitch('notify', { label: 'Notify' })],
    };
    expect(offeredSettings([account], { emailEnabled: false, signedIn: true })).toEqual([]);
    expect(offeredSettings([account], { emailEnabled: true, signedIn: true })).toHaveLength(1);
  });

  it('leaves a workbench without the hidden categories, what nests in them, and Appearance', () => {
    const row = (kind: string) => ({ kind });
    const offered = [
      { id: 'look', label: 'Look', rows: [row('appearance')] },
      { id: 'editor', label: 'Editor', rows: [row('appearance'), row('toggle')] },
      { id: 'account', label: 'Account', rows: [row('toggle')] },
      { id: 'tokens', label: 'Tokens', parent: 'account', rows: [row('toggle')] },
      { id: 'keys', label: 'Keys', parent: 'editor', rows: [row('toggle')] },
    ];
    const got = workbenchSettings(offered, new Set(['account']));
    expect(got.map((c) => [c.id, c.rows.length])).toEqual([
      ['editor', 1],
      ['keys', 1],
    ]);
  });
});

it("names a nested category by its parent's first", () => {
  const categories = [
    { id: 'account', label: 'Account' },
    { id: 'tokens', label: 'API Tokens', parent: 'account' },
    { id: 'lost', label: 'Lost', parent: 'gone' },
  ];
  expect(categories.map((c) => settingsPath(categories, c))).toEqual([
    'Account',
    'Account › API Tokens',
    'Lost',
  ]);
});
