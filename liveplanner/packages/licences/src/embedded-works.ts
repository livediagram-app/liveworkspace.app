import {
  FEATHER_WORK,
  INTER_WORK,
  LUCIDE_WORK,
  RESVG_WORKS,
  type EmbeddedWork,
} from '@liveworkspace/licences/tables';

// The works this product's bundlers cannot see into (docs/specs/002-project-scope/third-party-licences.md
// "What counts as shipped"). Every emitted binary asset must match at least one entry.

export const EMBEDDED_WORKS: readonly EmbeddedWork[] = [
  ...RESVG_WORKS,
  INTER_WORK,
  LUCIDE_WORK,
  FEATHER_WORK,
];
