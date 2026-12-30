// Each page kind offers its Pages tour track once (docs/specs/007-editor/pages-tour.md "Where it appears").
import { describe, expect, it } from 'vitest';
import { upgradeLegacyPreferences } from '@livesites/api-schema';
import { PAGES_TOUR_KINDS, pagesKindSeen, markPagesKindSeen } from './pages-tour';

describe('the Pages tour’s seen kinds', () => {
  it('counts a kind once answered', () => {
    expect(pagesKindSeen({}, 'wireframe')).toBe(false);
    expect(pagesKindSeen(markPagesKindSeen({}, 'wireframe'), 'wireframe')).toBe(true);
  });

  it('owes nothing once every kind is answered', () => {
    let prefs = {};
    for (const kind of PAGES_TOUR_KINDS) prefs = markPagesKindSeen(prefs, kind);
    expect(PAGES_TOUR_KINDS.every((k) => pagesKindSeen(prefs, k))).toBe(true);
  });

  it('offers every kind again to someone who answered the single tour before it split', () => {
    expect(pagesKindSeen({ pagesTourSeen: true }, 'wireframe')).toBe(false);
  });

  it('keeps every kind then toured seen for someone who had Power user mode on, as their blob is read', () => {
    // docs/specs/007-editor/power-user-mode.md "What happens to stored preferences".
    const prefs = upgradeLegacyPreferences({ powerUserMode: true, pagesTourSeen: true });
    expect(PAGES_TOUR_KINDS.filter((k) => !pagesKindSeen(prefs, k))).toEqual([]);
  });

  it('never lists a kind twice', () => {
    const prefs = markPagesKindSeen(markPagesKindSeen({}, 'wireframe'), 'wireframe');
    expect(prefs.pagesTourKinds).toEqual(['wireframe']);
  });
});
