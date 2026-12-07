'use client';

// The page Publish Roadmap's preview draws (docs/specs/026-plan/public-roadmap.md "The dialog"): the public page's own
// columns, built with the public route's allowlist (`publicRoadmapOf`, api-schema) from the editor's cards, its
// board's set-up and its tab's look. Memoised on what changes the page (the columns, types, fields and Voting, the
// cards, the board), never on the title, so typing a title redraws the heading alone. With no editor (a test, the
// plan not loaded) or the board not on a tab yet, the chosen columns come back empty and the look is null.
import { useMemo } from 'react';
import {
  publicRoadmapOf,
  type PublicRoadmapColumn,
  type RoadmapBoard,
  type RoadmapField,
  type RoadmapSettings,
} from '@liveplanner/api-schema';
import { normaliseBoardSetup, type Item } from '@liveplanner/items';
import { formLook, themePalette, type FormLook } from '@liveplanner/project';
import { useOptionalEditorContext } from '@/app/project/[id]/EditorContext';

/** The cards each preview column draws: enough to read as the page, few enough to stay light on a big board. */
export const ROADMAP_PREVIEW_CARDS = 4;

export type RoadmapPreviewPage = { columns: PublicRoadmapColumn[]; look: FormLook | null };

const NO_ITEMS: readonly Item[] = [];
const SEP = '\n';
const split = (key: string): string[] => (key ? key.split(SEP) : []);

export function useRoadmapPreview(
  board: RoadmapBoard | null,
  settings: RoadmapSettings | null,
): RoadmapPreviewPage | null {
  const editor = useOptionalEditorContext();
  const tabs = editor?.tabs;
  const itemsMap = editor?.plan.context.items;
  const types = editor?.plan.context.types;
  // The board's set-up and its tab's look, found again only when the tabs change.
  const found = useMemo(() => {
    if (!board || !tabs) return null;
    for (const tab of tabs) {
      const el = tab.elements.find((e) => e.id === board.id) as { planBoard?: unknown } | undefined;
      if (!el) continue;
      const setup = normaliseBoardSetup(el.planBoard);
      return setup ? { setup, look: formLook(tab), palette: themePalette(tab) } : null;
    }
    return null;
  }, [board, tabs]);
  const items = useMemo(() => (itemsMap ? [...itemsMap.values()] : NO_ITEMS), [itemsMap]);
  // Keyed by value: a draft's settings are a fresh object each render, its choices the same all the same.
  const columnsKey = settings?.columns.join(SEP);
  const typesKey = settings?.types.join(SEP);
  const fieldsKey = settings?.fields.join(SEP);
  const voting = settings?.voting ?? false;
  return useMemo(() => {
    if (!board || columnsKey === undefined || typesKey === undefined || fieldsKey === undefined)
      return null;
    const columns = split(columnsKey);
    if (!found || !types) {
      return {
        look: null,
        columns: board.columns
          .filter((c) => columns.includes(c.status))
          .map((c) => ({ name: c.name || 'Untitled', color: c.color, count: 0, cards: [] })),
      };
    }
    const page = publicRoadmapOf({
      settings: {
        title: '',
        columns,
        types: split(typesKey),
        fields: split(fieldsKey) as RoadmapField[],
        voting,
        formCode: null,
      },
      setup: found.setup,
      items,
      types,
      look: found.look,
      voter: null,
      suggestPath: null,
      palette: found.palette,
    });
    return {
      look: found.look,
      columns: page.columns.map((c) => ({ ...c, cards: c.cards.slice(0, ROADMAP_PREVIEW_CARDS) })),
    };
  }, [board, found, items, types, columnsKey, typesKey, fieldsKey, voting]);
}
