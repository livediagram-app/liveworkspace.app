'use client';

// The start panel (docs/specs/007-editor/start-diagramming.md "The panel"): an empty tab's one wide panel, a rail of categories
// beside a grid of large cards (StartCard) and a search across them. The panel itself is the shared one
// (@liveworkspace/workbench/components/start/StartPanel); this binds it to this editor's card grid, tint and help
// link for the start, whose × closes it.
import { createStartPanel } from '@liveworkspace/workbench/components/start/StartPanel';
import { chosenLabelInk } from '@liveworkspace/workbench/components/start/start-chosen-ink';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { StartCardGrid, startTint } from '@liveworkspace/workbench/components/start/StartCard';

export const StartPanel = createStartPanel({
  app: 'livesites',
  HelpLink: HelpArticleLink,
  CardGrid: StartCardGrid,
  tint: startTint,
  // The chosen rail row's label: the accent, darkened as far as it needs to read at AA on its tint (cyan as it is
  // read 4.42:1 in light).
  chosenInk: chosenLabelInk,
  sheet: true,
});
