// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { forgetLanding, landingNow } from './explorer-landing';

// A revoked pass sends its sessions here with `?ended=revoked` (each product's share-roles.md "Losing access is
// explained"): the Explorer reads it once, as a warning toast, and asks for it to be dropped from the address, so a
// reload or a later visit never says it again.
afterEach(() => {
  forgetLanding();
  window.history.replaceState(null, '', '/');
});

describe('the Explorer landing', () => {
  it('takes the revoked note from the address, in the app’s word, and asks to drop it', () => {
    window.history.replaceState(null, '', '/explorer?from=livediagram&ended=revoked');
    const landed = landingNow();
    expect(landed.leave).toBeNull();
    if (landed.leave !== null) return;
    expect(landed.notice).toBe(
      'The link you opened that canvas with was revoked, so it is no longer open to you.',
    );
    expect(landed.strip).toBe(true);
  });

  it('says nothing, and drops nothing, without the note', () => {
    window.history.replaceState(null, '', '/explorer?from=livediagram');
    const landed = landingNow();
    if (landed.leave !== null) throw new Error('expected to stay');
    expect(landed.notice).toBeNull();
    expect(landed.strip).toBe(false);
  });

  // Teams are run in the Explorer, the Invites beside them; the app is kept (Work Tracker 1681).
  it('sends `?settings=teams` on to the Invites, keeping the app', () => {
    window.history.replaceState(null, '', '/explorer?from=liveplanner&settings=teams');
    expect(landingNow()).toEqual({ leave: '/explorer/invites?from=liveplanner' });
    forgetLanding();
    window.history.replaceState(null, '', '/explorer?settings=teams');
    expect(landingNow()).toEqual({ leave: '/explorer/invites' });
  });

  it('reads the address afresh on the next visit', () => {
    window.history.replaceState(null, '', '/explorer?ended=revoked');
    expect(landingNow()).toMatchObject({ notice: expect.stringMatching(/revoked/) });
    forgetLanding();
    window.history.replaceState(null, '', '/explorer');
    expect(landingNow()).toMatchObject({ notice: null });
  });

  // An editor that archived its open item leaves for here (one-explorer.md "Archiving the open item").
  it('takes the item an editor archived on its way here, and asks to drop it', () => {
    window.history.replaceState(null, '', '/explorer?archived=d1&title=Roadmap');
    const landed = landingNow();
    if (landed.leave !== null) throw new Error('expected to stay');
    expect(landed.archived).toEqual({ id: 'd1', title: 'Roadmap' });
    expect(landed.trashed).toBeNull();
    expect(landed.strip).toBe(true);
    forgetLanding();
    window.history.replaceState(null, '', '/explorer');
    expect(landingNow()).toMatchObject({ archived: null });
  });
});

// Offline comes along (one-explorer.md, Work Tracker 2018): the carry is taken on landing, and an open item's door
// naming an item the app's Offline copy holds goes on to the app's own Offline view.
describe('Offline carried from an app', () => {
  it('takes the carry, and sends an item the copy holds on to the app’s Offline view', async () => {
    const { encodeOfflineCarry, OFFLINE_CARRY_PARAM, readOfflineCopy } =
      await import('@liveworkspace/explorer/this-browser');
    const { siteOfApp, APP_ITEMS } = await import('@liveworkspace/sites');
    const map = {
      id: 'm1',
      title: 'Map',
      createdAt: 1,
      updatedAt: 2,
      lastOpenedAt: 3,
      trashedAt: null,
    };
    Object.defineProperty(document, 'referrer', {
      value: `${siteOfApp('livediagram').url}/document/m1`,
      configurable: true,
    });
    window.history.replaceState(
      null,
      '',
      `/explorer?item=m1&from=livediagram#${OFFLINE_CARRY_PARAM}=${encodeOfflineCarry('livediagram', [map])}`,
    );
    const landed = landingNow();
    expect(readOfflineCopy('livediagram')?.items).toHaveLength(1);
    expect(landed.leave).toMatch(new RegExp(`${APP_ITEMS.livediagram.offlinePath}\\?item=m1$`));
    // Another item is the index's: the page stays and opens its place.
    forgetLanding();
    window.history.replaceState(null, '', '/explorer?item=cloud&from=livediagram');
    expect(landingNow()).toMatchObject({ leave: null, item: 'cloud' });
    localStorage.clear();
    Object.defineProperty(document, 'referrer', { value: '', configurable: true });
  });
});
