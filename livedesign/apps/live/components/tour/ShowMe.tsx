'use client';

// Show Me (docs/specs/007-editor/show-me.md): the editors' one button and stage
// (@liveworkspace/workbench/components/tour/ShowMe), over this editor's tour stage and help articles.
import { createShowMeStage } from '@liveworkspace/workbench/components/tour/ShowMe';
import { helpArticleHref, type HelpArticleKey } from '@/lib/help-articles';
import { TourStage } from './TourStage';

export { SHOW_ME_HINT, ShowMeButton } from '@liveworkspace/workbench/components/tour/ShowMe';

export const ShowMeStage = createShowMeStage<HelpArticleKey>({ TourStage, helpArticleHref });
