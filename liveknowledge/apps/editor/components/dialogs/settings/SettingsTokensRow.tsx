'use client';

import { createSettingsTokensRow } from '@liveworkspace/workbench/components/dialogs/settings/SettingsTokensRow';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { useWorkbenchPairings } from '@/hooks/persistence/useWorkbenchPairings';
import { useRelativeNow } from '@/lib/relative-time';

// The one row of liveknowledge's API Tokens category (docs/specs/015-api/public-api-and-tokens.md), this editor's words and api handed in.
export const SettingsTokensRow = createSettingsTokensRow({
  useAccountBootstrap,
  useWorkbenchPairings,
  useRelativeNow,
  guideLink: <HelpArticleLink article="connectAiTool" variant="text" label="Read the guide" />,
  pairingWords: { one: 'document', several: 'diagrams' },
});
