import { INTER_WORK, LUCIDE_WORK, type EmbeddedWork } from '@liveworkspace/licences/tables';

// The works livemanage's bundlers cannot see into. Every emitted binary asset must match at least one entry.
export const EMBEDDED_WORKS: readonly EmbeddedWork[] = [INTER_WORK, LUCIDE_WORK];
