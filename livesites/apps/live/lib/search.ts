// The global SearchPanel's results (docs/specs/008-canvas/canvas-and-palette.md "Search panel"): this editor's
// binding of the shared search (@liveworkspace/workbench/lib/editor-search), with its own nouns
// ("Sites", "Untitled site"), and its element types; a table with no label is
// found by the first of its cells that matches. The matcher, caps and section order are the shared module's.
//
// Lives in lib/ rather than next to the component so the test suite can import it directly without the 'use client'
// boundary and the dynamic-import wrapping.
import {
  buildEditorSearchResults,
  type EditorSearchConfig,
  type EditorSearchInput,
} from '@liveworkspace/workbench/lib/editor-search/build-search-results';
import type {
  EditorSearchGroup,
  EditorSearchItem,
} from '@liveworkspace/workbench/lib/editor-search/types';
import type { Tab } from '@livesites/design';
import { UNTITLED_SITE_NAME } from '@livesites/templates';

export type {
  CommandSearchItem,
  HelpSearchItem,
  SettingSearchItem,
} from '@liveworkspace/workbench/lib/editor-search/types';

// The element type literal each element result carries, so callers can show a per-type icon.
type ElementType =
  | 'shape'
  | 'text'
  | 'sticky'
  | 'image'
  | 'freehand'
  | 'path'
  | 'table'
  | 'annotation'
  | 'link-card'
  | 'video'
  | 'arrow';

export type SearchResultItem = EditorSearchItem<'site', ElementType, never>;
export type SearchGroup = EditorSearchGroup<'sites', SearchResultItem>;

const SEARCH: EditorSearchConfig<'site', 'sites'> = {
  library: { kind: 'site', key: 'sites', label: 'Sites', untitled: UNTITLED_SITE_NAME },
  tableCells: true,
};

// `sites` are this editor's own; `teamSites` its team-library ones. Everything else is the shared input.
type SearchInput = Omit<
  EditorSearchInput<Tab, never>,
  'library' | 'teamLibrary' | 'tabGroups' | 'paletteItems'
> & {
  sites: EditorSearchInput<Tab, never>['library'];
  teamSites?: EditorSearchInput<Tab, never>['teamLibrary'];
};

export function buildSearchResults(input: SearchInput): SearchGroup[] {
  const { sites: siteItems, teamSites, ...rest } = input;
  return buildEditorSearchResults({ ...rest, library: siteItems, teamLibrary: teamSites }, SEARCH);
}
