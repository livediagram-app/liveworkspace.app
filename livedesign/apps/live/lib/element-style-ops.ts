import type { Element } from '@livedesign/design';
import type { ElementStyleOps as SharedElementStyleOps } from '@liveworkspace/workbench/lib/element-style-ops';

// The element menu's generic style writes, over this product's own elements.
export type ElementStyleOps = SharedElementStyleOps<Element>;
