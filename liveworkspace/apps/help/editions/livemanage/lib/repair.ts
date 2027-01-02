// What a repair of this browser may clear for livemanage (docs/specs/007-editor/load-recovery.md "Repairing a
// browser"): its own settings and caches. livemanage has no guests, so there is no guest identity to keep. The Offline
// store is a database, which a repair never opens.
const PREFIXES = ['livemanage:', 'livemanage-'] as const;

/** The throwaway key and database the browser checks write. */
export const REPAIR_PROBE = 'livemanage-probe';

export const isRepairClearable = (key: string): boolean => PREFIXES.some((p) => key.startsWith(p));
