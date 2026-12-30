// The shared theme pick (@liveworkspace/design-model/tab-theme-apply) and how a page's own fill follows it, over this
// product's tabs and pages.
import { createPageThemeFollow } from '@liveworkspace/design-model/page-theme-follow';
import { createTabTheme } from '@liveworkspace/design-model/tab-theme-apply';
import { pagesOf, withPages, type Page } from './page';
import { pagesInkFor } from './page-ink';
import type { Tab } from './tab-type';

export const withPageBackgroundsFollowingTheme = createPageThemeFollow<Tab, Page>({
  pagesOf,
  withPages,
  pagesInkFor,
});
export const tabWithTheme = createTabTheme<Tab>(withPageBackgroundsFollowingTheme);
