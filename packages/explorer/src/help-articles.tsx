// The help articles the Explorer's own dialogs and drawers link from their Help (liveworkspace/docs/specs/
// 022-interface-design/close-button.md "Help and the close, one well"). Each is a path under /help that every app's
// help centre and liveworkspace.app's hold, so the Explorer links it on whichever site it is drawn without the host
// passing anything. Its hover card is "Learn about …" and one line on what the article covers, as each app's help
// links say it.

import { HelpLink } from './dialogs/share/HelpLink';

export const EXPLORER_HELP = {
  folders: {
    href: '/help/explorer/folders/',
    title: 'Learn about folders',
    description: 'Making folders, filing work in them, and moving or renaming them.',
  },
  defaultFolders: {
    href: '/help/explorer/folders/default-folders/',
    title: 'Learn about default folders',
    description: 'Where new work goes when you make it without choosing a place.',
  },
  uploadedFiles: {
    href: '/help/explorer/uploaded-files/',
    title: 'Learn about files you upload',
    description: 'Adding any file to a space, and opening, sharing and placing it.',
  },
  home: {
    href: '/help/explorer/home/',
    title: 'Learn about Home',
    description: 'Pinned, Recent, the Inbox, and the widgets you add and arrange.',
  },
  history: {
    href: '/help/explorer/home/#history',
    title: 'Learn about History',
    description: 'Everything that happened to an item in the last 30 days.',
  },
  walkthroughs: {
    href: '/help/collaboration/walkthroughs/',
    title: 'Learn about walkthroughs',
    description: 'Recording one, watching it back, and sharing a link.',
  },
  explorerPage: {
    href: '/help/explorer/explorer-page/',
    title: 'Learn about the Explorer',
    description: 'Your spaces, their sections and every app’s work in one place.',
  },
  teams: {
    href: '/help/collaboration/teams/',
    title: 'Learn about teams',
    description: 'Making a team, its logo, and the work its members share.',
  },
  invites: {
    href: '/help/collaboration/teams/roles-and-invites/',
    title: 'Learn about roles and invites',
    description: 'Who can do what in a team, and inviting people by email or link.',
  },
  importPeople: {
    href: '/help/collaboration/teams/import-people/',
    title: 'Learn about importing people',
    description: 'The CSV’s columns, checking the import and what happens next.',
  },
  organisations: {
    href: '/help/collaboration/teams/organisations/',
    title: 'Learn about organisations',
    description: 'How an organisation groups its teams, its roles and its Pro.',
  },
} as const;

export type ExplorerHelpArticle = keyof typeof EXPLORER_HELP;

/** A dialog's or drawer's Help, for its header's `help` (or a HeaderCloseWell's). */
export function ExplorerHelp({ article }: { article: ExplorerHelpArticle }) {
  const { href, title, description } = EXPLORER_HELP[article];
  return <HelpLink href={href} label={title} description={description} variant="header" />;
}
