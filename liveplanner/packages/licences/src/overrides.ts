import {
  RESVG_OVERRIDES,
  VECTOR_EXPORT_OVERRIDES,
  type Override,
} from '@liveworkspace/licences/tables';

// Texts for exact package versions liveplanner ships that carry no licence file
// (docs/specs/002-project-scope/third-party-licences.md "Licence texts"), keyed to the version.
export const OVERRIDES: readonly Override[] = [
  // resvg-js, the PNG export's rasteriser.
  ...RESVG_OVERRIDES,
  // fontkit's dfa and its WOFF2 decoder, in the PDF export (@liveworkspace/vector-export).
  ...VECTOR_EXPORT_OVERRIDES,
];
