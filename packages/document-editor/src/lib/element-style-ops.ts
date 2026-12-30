import type { Element } from '@liveworkspace/document-model';
import type { ElementStyleOps as SharedElementStyleOps } from '@liveworkspace/workbench/lib/element-style-ops';

// The element menu's generic style writes, over the documents' own elements.
export type ElementStyleOps = SharedElementStyleOps<Element>;
