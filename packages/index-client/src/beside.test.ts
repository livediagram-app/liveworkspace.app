import { describe, expect, it } from 'vitest';
import {
  BESIDE_KIND_IDS,
  BESIDE_KINDS,
  BESIDE_OFFERS,
  BESIDE_SUGGESTED,
  besideName,
  besideTitle,
  isBesideKindId,
  isBesideKindInput,
  isBesideOfferId,
  readBesideInput,
} from './beside';
import { APPS, TITLE_MAX } from './constants';

describe('a file made beside an item (Work Tracker 1281)', () => {
  it('offers a liveplanner Project Planner named Plan', () => {
    expect(BESIDE_OFFERS.plan).toMatchObject({
      app: 'liveplanner',
      template: 'project-planner',
      name: 'Plan',
    });
    expect(isBesideOfferId('plan')).toBe(true);
    expect(isBesideOfferId('constructor')).toBe(false);
    expect(isBesideOfferId(7)).toBe(false);
  });

  it('names the file after its host, within a title', () => {
    expect(besideTitle('Offline Sync', BESIDE_OFFERS.plan)).toBe('Offline Sync Plan');
    expect(besideTitle('  ', BESIDE_OFFERS.plan)).toBe('Plan');
    const long = besideTitle('x'.repeat(TITLE_MAX), BESIDE_OFFERS.plan);
    expect(long).toHaveLength(TITLE_MAX);
    expect(long.endsWith(' Plan')).toBe(true);
  });

  it('reads exactly its fields, and refuses the malformed', () => {
    expect(
      readBesideInput({ offer: 'plan', tabId: 'tab-1', level: 'view', both: true, x: 1 }),
    ).toEqual({ offer: 'plan', tabId: 'tab-1', level: 'view', both: true });
    expect(readBesideInput({ offer: 'plan', tabId: 'tab-1' })).toEqual({
      offer: 'plan',
      tabId: 'tab-1',
    });
    for (const bad of [
      null,
      [],
      'plan',
      { offer: 'deck', tabId: 'tab-1' },
      { offer: 'plan', tabId: 'a b' },
      { offer: 'plan', tabId: 5 },
      { offer: 'plan', tabId: 'tab-1', level: 'owner' },
      { offer: 'plan', tabId: 'tab-1', both: 'yes' },
    ])
      expect(readBesideInput(bad)).toBeNull();
  });
});

describe("the Connect File wizard's kinds (Work Tracker 1814)", () => {
  it('lists every app but livehuddle, each kind with its plainest start first and no template twice', () => {
    expect(BESIDE_KIND_IDS.map((id) => BESIDE_KINDS[id].app)).toEqual([
      'livedocuments',
      'livedocuments',
      'livedocuments',
      'livediagram',
      'liveplanner',
      'livedesign',
      'liveknowledge',
      'livesites',
    ]);
    for (const id of BESIDE_KIND_IDS) {
      const kind = BESIDE_KINDS[id];
      expect(kind.id).toBe(id);
      expect(kind.templates[0]!.title).toBe('Blank');
      expect(new Set(kind.templates.map((t) => t.id)).size).toBe(kind.templates.length);
    }
    expect(isBesideKindId('slide-deck')).toBe(true);
    expect(isBesideKindId('space')).toBe(false);
    expect(isBesideKindId('constructor')).toBe(false);
  });

  it('suggests a kind for every app: a deck beside a plan, a plan beside a diagram', () => {
    for (const app of APPS) expect(isBesideKindId(BESIDE_SUGGESTED[app])).toBe(true);
    expect(BESIDE_SUGGESTED.liveplanner).toBe('slide-deck');
    expect(BESIDE_SUGGESTED.livediagram).toBe('plan');
    // A site beside an article, to publish it.
    expect(BESIDE_SUGGESTED.livesites).toBe('article');
  });

  it('names the file after its host and the kind, within a title', () => {
    expect(besideName('Website Relaunch', 'Deck')).toBe('Website Relaunch Deck');
    expect(besideName('', 'Deck')).toBe('Deck');
    expect(besideName('y'.repeat(TITLE_MAX + 4), 'Deck')).toHaveLength(TITLE_MAX);
  });

  it("reads a kind, one of its templates and a trimmed name, and refuses what isn't", () => {
    const read = readBesideInput({
      kind: 'slide-deck',
      template: 'launch-keynote',
      name: '  Launch Deck ',
      tabId: 't1',
      both: true,
    });
    expect(read).toEqual({
      kind: 'slide-deck',
      template: 'launch-keynote',
      name: 'Launch Deck',
      tabId: 't1',
      both: true,
    });
    expect(isBesideKindInput(read!)).toBe(true);
    expect(readBesideInput({ kind: 'plan', tabId: 't1' })).toEqual({ kind: 'plan', tabId: 't1' });
    expect(isBesideKindInput(readBesideInput({ offer: 'plan', tabId: 't1' })!)).toBe(false);
    for (const bad of [
      { kind: 'space', tabId: 't1' },
      { kind: 'plan', tabId: 't1', template: 'launch-keynote' },
      { kind: 'plan', tabId: 't1', template: 7 },
      { kind: 'plan', tabId: 't1', name: '   ' },
      { kind: 'plan', tabId: 't1', name: 5 },
      { kind: 'plan', tabId: 't1', name: 'n'.repeat(TITLE_MAX + 1) },
      { kind: 'plan', offer: 'plan', tabId: 't1' },
      { kind: 'plan' },
    ])
      expect(readBesideInput(bad)).toBeNull();
  });
});
