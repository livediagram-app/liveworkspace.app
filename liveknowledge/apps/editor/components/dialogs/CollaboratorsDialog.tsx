'use client';

// The Collaborators modal (docs/specs/012-collaboration/collaborator-enhancements.md), every editor's, over this one's
// tabs, avatars and help.
import { createCollaboratorsDialog } from '@liveworkspace/workbench/components/dialogs/CollaboratorsDialog';
import type { Tab } from '@liveknowledge/document';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { ParticipantAvatar } from '@/components/primitives/ParticipantAvatar';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { legibleTabAccent } from '@/lib/tab-accent';

export const CollaboratorsDialog = createCollaboratorsDialog<Tab>({
  help: <HelpArticleLink article="livePresence" variant="header" />,
  ParticipantAvatar,
  useAppearance,
  tabAccent: legibleTabAccent,
  anotherTab: 'Another Page',
});
