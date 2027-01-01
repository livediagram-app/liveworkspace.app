'use client';

import { createMovablePanel } from '@liveworkspace/workbench/components/primitives/MovablePanel';
import { usePopoverTopClearance } from '@liveworkspace/workbench/components/primitives/usePopoverTopClearance';
import type { HelpArticleKey } from '@/lib/help-articles';
import { HelpArticleLink } from './HelpArticleLink';

export const MovablePanel = createMovablePanel<HelpArticleKey>({
  HelpArticleLink,
  usePopoverTopClearance,
  arrowUnderContents: true,
});
