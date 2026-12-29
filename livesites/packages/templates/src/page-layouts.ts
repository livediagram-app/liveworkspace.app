// Page layouts (docs/specs/007-editor/pages-mode.md "Layouts"): ready-made arrangements put onto
// one page, to start from and then edit. A wireframe page's come from wireframe-layouts; layout-catalogue says which
// a page offers.
import type { WireframeLayoutId } from './wireframe-layouts';

export type { LayoutBox } from './page-layout-kit';

// Every layout's id: the wireframe layouts'.
export type PageLayoutId = WireframeLayoutId;
