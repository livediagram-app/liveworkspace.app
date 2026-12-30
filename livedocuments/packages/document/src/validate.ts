// Runtime structural validation for this product's elements and tabs: the shared rules
// (@liveworkspace/document-model/validate) and a text box's Backdrop.
import { createDocumentValidation } from '@liveworkspace/document-model/validate';
import { oneOfRule } from '@liveworkspace/model-core/validate-primitives';
import type { Element, Tab } from './index';
import { isTextBackdrop, TEXT_BACKDROPS } from './text-backdrop';

const validation = createDocumentValidation<Element, Tab>({
  // Its Backdrop (docs/specs/011-theme/page-designs.md "Backdrop per text box"); absent is Auto.
  textChecks: [{ field: 'backdrop', valid: isTextBackdrop, rule: oneOfRule([...TEXT_BACKDROPS]) }],
});

export const elementValidationIssue = validation.elementValidationIssue;
export const isValidElement: (el: unknown) => el is Element = validation.isValidElement;
export const isValidTab: (tab: unknown) => tab is Tab = validation.isValidTab;
