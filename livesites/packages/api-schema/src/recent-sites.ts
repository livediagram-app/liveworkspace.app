// The recent-sites note (docs/specs/019-marketing/returning-visitor.md "The old note"): the editor used to
// leave a note of your recent sites, and their snapshots in Cache Storage, for the landing page's hero. Neither
// is written or read now; the names stay so signing out can clear what an older editor left behind.

// The localStorage key the note lived under.
export const RECENT_SITES_KEY = 'livesites:recent-sites:v1';

// The Cache Storage caches that held the noted sites' snapshot SVGs (v1 before October 2026's v2).
export const RECENT_THUMBS_CACHE = 'livesites-recent-thumbs-v2';
export const RECENT_THUMBS_CACHE_LEGACY = 'livesites-recent-thumbs-v1';
