// Highlight Others' Changes, for every editor that outlines a peer's edit (not livesites).
import { onByDefault } from '../settings-row-kit';

export const HIGHLIGHT_PEER_CHANGES_ROW = {
  section: 'Collaborate',
  kind: 'toggle',
  key: 'highlightPeerChanges',
  label: "Highlight Others' Changes",
  keywords:
    'highlight changes edits collaborators participants others peers flash ring outline reveal show who changed',
  description:
    'Briefly marks what someone else adds, changes or removes, in their colour, so you can see where they are working.',
  ...onByDefault('highlightPeerChanges'),
  event: { category: 'UI', on: 'HighlightPeerChangesOn', off: 'HighlightPeerChangesOff' },
} as const;
