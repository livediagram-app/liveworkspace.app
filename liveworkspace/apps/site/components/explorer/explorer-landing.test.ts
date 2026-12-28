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

// Offline is a view on liveworkspace.app like any other (one-explorer.md "Offline on liveworkspace.app"): its address
// stays, and an open item's door stays to be looked up (useItemArrival, once the pointers are read).
describe('Offline on liveworkspace.app', () => {
  it('stays on Offline, and keeps an Offline item’s door to look up', () => {
    window.history.replaceState(null, '', '/explorer/offline?from=livediagram');
    expect(landingNow()).toMatchObject({ leave: null, item: null });
    forgetLanding();
    window.history.replaceState(null, '', '/explorer?item=m1&from=livediagram');
    expect(landingNow()).toMatchObject({ leave: null, item: 'm1' });
  });
});
