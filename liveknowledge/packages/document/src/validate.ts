// Runtime structural validation of a tab: the shared rules (@liveworkspace/document-model/validate) and a page's parent
// in the page tree.
import { createDocumentValidation } from '@liveworkspace/document-model/validate';
import type { Element, Tab } from './index';
import { parseTabParent } from './page-tree';

const validation = createDocumentValidation<Element, Tab>({
  // A page's parent in the page tree is another page's id: never a value that is no id, never the page itself.
  tabValid: (tab) =>
    tab.parent === undefined || (parseTabParent(tab.parent) !== undefined && tab.parent !== tab.id),
});

export const isValidTab: (tab: unknown) => tab is Tab = validation.isValidTab;
