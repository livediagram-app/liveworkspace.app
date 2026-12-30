// The shared re-inking and its text grounds (@liveworkspace/design-model), over this product's pages.
import { createPageInk } from '@liveworkspace/design-model/page-ink';
import { createTextGround } from '@liveworkspace/design-model/text-contrast';
import type { Element } from './element-types';
import { layOutPages, pagesOf, type Page } from './page';

export * from '@liveworkspace/design-model/page-ink';

export const { pagesInkFor, pageInkFor, withPageInkFor } = createPageInk<Element, Page>({
  pagesOf,
  layOutPages,
});
export const textGroundOf = createTextGround<Page>({ pagesOf, layOutPages });
