// docs/specs/011-theme/brand-kit.md "New documents in a team start branded": a team's kit with Start Branded on dresses
// every starting tab before the first save, its logo placed once; any other answer, or a slow one, changes nothing.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Page, Tab } from '@livedocuments/document';
import type { BrandKit } from '@liveworkspace/settings/brand-kit';
import type { OfferedKit } from './offered-kits';
import { brandedTabs, startBrandedKit } from './start-branded';

const KIT: BrandKit = {
  name: 'Northwind',
  logos: { light: 'data:image/png;base64,AAAA', dark: null },
  colours: [{ name: 'Navy', hex: '#1e3a5f', role: 'primary' }],
  fonts: { heading: 'space-grotesk', body: 'inter' },
  startBranded: true,
};
const offered = (kits: OfferedKit[]) => vi.fn(async () => kits);

afterEach(() => vi.useRealTimers());

describe('a new team document', () => {
  it('starts in the team’s kit when the team says so', async () => {
    expect(
      await startBrandedKit('t1', 100, offered([{ owner: 'team', kit: KIT, label: 'N' }])),
    ).toBe(KIT);
  });

  it('starts as it was with the switch off, only a person’s kit, no team, or a failed read', async () => {
    const off = { ...KIT, startBranded: false };
    expect(
      await startBrandedKit('t1', 100, offered([{ owner: 'team', kit: off, label: 'N' }])),
    ).toBeNull();
    expect(
      await startBrandedKit('t1', 100, offered([{ owner: 'you', kit: KIT, label: 'Mine' }])),
    ).toBeNull();
    expect(
      await startBrandedKit(null, 100, offered([{ owner: 'team', kit: KIT, label: 'N' }])),
    ).toBeNull();
    expect(
      await startBrandedKit(
        't1',
        100,
        vi.fn(() => Promise.reject(new Error('down'))),
      ),
    ).toBeNull();
  });

  it('waits only a moment for the kit', async () => {
    vi.useFakeTimers();
    const never = vi.fn(() => new Promise<readonly OfferedKit[]>(() => {}));
    const answer = startBrandedKit('t1', 2500, never);
    await vi.advanceTimersByTimeAsync(2500);
    expect(await answer).toBeNull();
  });

  it('dresses every tab, placing the title slides’ logo once', async () => {
    const slides = (id: string) =>
      ({
        id,
        name: id,
        elements: [],
        pages: [
          { id: `${id}-p`, kind: 'slide', size: 'slide', orientation: 'landscape' },
        ] as Page[],
      }) as unknown as Tab;
    const place = vi.fn(async () => ({ imageId: 'img', width: 200, height: 100 }));
    const tabs = await brandedTabs([slides('a'), slides('b')], KIT, place);
    expect(place).toHaveBeenCalledTimes(1);
    expect(tabs.map((t) => t.theme)).toEqual([
      'kit-1e3a5f-1e3a5f-ffffff-0f172a',
      'kit-1e3a5f-1e3a5f-ffffff-0f172a',
    ]);
    expect(tabs.map((t) => t.elements.map((e) => e.id))).toEqual([
      ['brand-logo-a-p'],
      ['brand-logo-b-p'],
    ]);
  });
});
