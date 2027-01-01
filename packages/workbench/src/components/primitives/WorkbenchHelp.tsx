'use client';

// Help for the workbench's own modals, drawers and tool panels (liveworkspace/docs/specs/022-interface-design/
// close-button.md "Help and the close, one well"): Help's half of the header's Help and close pill, linking the
// help-centre article that explains the surface. Each app serves its help at `/help` on its own address, so the link
// is the app's own `/help/<path>/`. A surface shown in several apps lists its articles most specific first, each with
// the apps whose help holds it (the catalogue's `apps`, checked by WorkbenchHelp.test.ts), and the app on show takes
// the first that applies to it. A host that knows better hands its own help link instead.
import type { ReactNode } from 'react';
import { HeaderHelpLink } from '@liveworkspace/ui';
import { appOfAnyOrigin, appOfSite, type AppName } from '@liveworkspace/sites';

/** An app with help of its own: every app is a help scope (liveworkspace/docs/specs/017-help/help-centre.md). */
export type HelpApp = AppName;

export type WorkbenchHelpArticle = {
  /** The article's path under `/help`, and a heading's anchor on it where one fits. */
  path: string;
  hash?: string;
  /** The link's name and hover card title, the article's. */
  title: string;
  description: string;
  /** The apps whose help holds the article. */
  apps: readonly HelpApp[];
};

const ALL_APPS: readonly HelpApp[] = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'livehuddle',
  'liveknowledge',
  'livesites',
];

const SEND_TO: WorkbenchHelpArticle = {
  path: 'collaboration/send-to',
  title: 'Learn about Send To',
  description: 'Send this work, or a part of it, on to a plan, a document or a knowledgebase.',
  apps: ['livediagram', 'livedocuments', 'livedesign', 'liveknowledge'],
};

// livesites's help holds none of the canvas, tab or Send To articles: a site is pages and sections, one tab.
const CANVAS_APPS: readonly HelpApp[] = ['livediagram', 'livedocuments', 'livedesign'];

const DATA_ELEMENTS: WorkbenchHelpArticle = {
  path: 'palette/tools/data-elements',
  title: 'Learn about data elements',
  description: 'Charts, legends and the other elements drawn from rows you edit.',
  apps: CANVAS_APPS,
};

const PLAN_VISUALISATIONS: WorkbenchHelpArticle = {
  path: 'plan/visualisations',
  title: 'Learn about visualisations',
  description: 'Charts and the other elements a plan draws from its rows.',
  apps: ['liveplanner'],
};

const QUICK_CONTROLS: WorkbenchHelpArticle = {
  path: 'user-interface/quick-controls',
  title: 'Learn about Tools',
  description: 'The tools that work on the whole file, and pinning one to the bar.',
  apps: ALL_APPS,
};

export const WORKBENCH_HELP = {
  tools: [QUICK_CONTROLS],
  learn: [
    {
      path: 'getting-started/diagram-tour',
      title: 'Learn about Watch It Built',
      description: 'The short tours that build a canvas in front of you.',
      apps: ['livediagram'],
    },
    {
      path: 'plan/plan-tour',
      title: 'Learn about the Plan Tour',
      description: 'The short tours of a plan, a board and its cards.',
      apps: ['liveplanner'],
    },
    {
      path: 'pages/pages-tour',
      title: 'Learn about the Pages Tour',
      description: 'The short tours of pages and what goes on them.',
      apps: ['livedocuments', 'livedesign'],
    },
    {
      ...QUICK_CONTROLS,
      title: 'Learn about the Learn button',
      description: 'Where the tours are, and how to start one.',
    },
  ],
  phoneApps: [
    {
      path: 'supported-devices/mobile',
      title: 'Learn about using a phone',
      description: 'The Apps drawer, the bottom bar and the gestures on a phone.',
      apps: ALL_APPS,
    },
  ],
  startCall: [
    {
      path: 'collaboration/start-a-call',
      title: 'Learn about calls',
      description: 'Start a call about this file, and choose where it opens.',
      apps: ALL_APPS,
    },
  ],
  offline: [
    {
      path: 'privacy-and-security/offline-mode',
      title: 'Learn about Offline mode',
      description: 'What stays in this browser, and moving it to your account.',
      apps: ALL_APPS,
    },
  ],
  signIn: [
    {
      path: 'getting-started/guest-vs-account',
      title: 'Learn about guests and accounts',
      description: 'What a guest can do, and what signing in adds.',
      apps: ALL_APPS,
    },
  ],
  sendTo: [SEND_TO],
  sendToPlan: [
    {
      path: 'collaboration/send-to-plan',
      title: 'Learn about Send to Plan',
      description: 'Turn what you are reading into cards on a plan.',
      apps: ALL_APPS.filter((app) => app !== 'livesites'),
    },
  ],
  sendToKnowledge: [
    {
      path: 'collaboration/send-to-knowledge-base',
      title: 'Learn about Send to Knowledge Base',
      description: 'Write this work up as a page in a knowledgebase.',
      apps: ['livediagram', 'liveknowledge'],
    },
    SEND_TO,
  ],
  sendToDiagram: [
    {
      path: 'collaboration/send-to-diagram',
      title: 'Learn about Send to Diagram',
      description: 'Draw what you are reading as a diagram, and keep it in step.',
      apps: ['liveknowledge'],
    },
    SEND_TO,
  ],
  connectFile: [
    {
      path: 'tabs/connected-files',
      title: 'Learn about connected files',
      description: 'Make a file or connect one you have, as a tab here.',
      apps: ['livediagram', 'liveplanner', 'livedocuments', 'livedesign', 'livehuddle'],
    },
    {
      path: 'knowledgebase/embedding-from-other-apps',
      title: 'Learn about files from other apps',
      description: 'Connect a canvas, a plan, a document or a design to this knowledgebase.',
      apps: ['liveknowledge'],
    },
  ],
  embedFile: [
    {
      path: 'palette/embed-elements',
      hash: 'embed-file',
      title: 'Learn about Embed File',
      description: 'Show a file from any of the apps here, live and read-only.',
      apps: ['livediagram', 'livedocuments', 'livedesign'],
    },
    {
      path: 'plan/dashboards',
      hash: 'embed-a-file',
      title: 'Learn about Embed File',
      description: 'Show a file from any of the apps on a dashboard, live and read-only.',
      apps: ['liveplanner'],
    },
    {
      path: 'knowledgebase/embedding-from-other-apps',
      title: 'Learn about Embed File',
      description: 'Show a file from any of the apps on a page, live and read-only.',
      apps: ['liveknowledge'],
    },
  ],
  // A file from the Explorer: its chooser here, and its viewer over the editor.
  uploadedFiles: [
    {
      path: 'explorer/uploaded-files',
      title: 'Learn about files you upload',
      description: 'Keep files in the Explorer, and put one in your work.',
      apps: ALL_APPS,
    },
  ],
  liveData: [
    {
      path: 'palette/tools/data-elements/live-data',
      title: 'Learn about live data from a plan',
      description: 'Keep a chart or a table in step with a plan.',
      apps: ['livediagram', 'livedocuments', 'livedesign'],
    },
    {
      path: 'knowledgebase/writing-on-a-page',
      title: 'Learn about charts on a page',
      description: 'Pictures, charts and drawings on a knowledgebase page.',
      apps: ['liveknowledge'],
    },
  ],
  codeBlocks: [
    {
      path: 'palette/tools/code-blocks',
      title: 'Learn about code blocks',
      description: 'Paste or type a snippet, and pick its language.',
      apps: ['livediagram', 'livedocuments', 'livedesign'],
    },
    {
      path: 'knowledgebase/writing-on-a-page',
      title: 'Learn about writing on a page',
      description: 'Text styles, code and the slash menu on a knowledgebase page.',
      apps: ['liveknowledge'],
    },
  ],
  tabFolders: [
    {
      path: 'tabs/tab-folders',
      title: 'Learn about Tab Folders',
      description: 'Group related tabs under one named folder on the tab bar.',
      apps: ['livediagram', 'liveplanner', 'livedocuments', 'livedesign', 'livehuddle'],
    },
  ],
  // An element's rows dialogs (ElementRowsDialogs): the element's own article, else data elements.
  rowsTable: [
    {
      path: 'palette/tools/tables',
      title: 'Learn about tables',
      description: 'A table’s header, striping and cells.',
      apps: CANVAS_APPS,
    },
    PLAN_VISUALISATIONS,
  ],
  rowsChecklist: [
    {
      path: 'palette/tools/checklists',
      title: 'Learn about checklists',
      description: 'Items to tick off, kept on the canvas.',
      apps: CANVAS_APPS,
    },
    PLAN_VISUALISATIONS,
  ],
  rowsLegend: [
    {
      path: 'palette/tools/data-elements/legend',
      title: 'Learn about legends',
      description: 'What each colour or mark on a chart means.',
      apps: CANVAS_APPS,
    },
    PLAN_VISUALISATIONS,
  ],
  rowsData: [DATA_ELEMENTS, PLAN_VISUALISATIONS],
  bringFocus: [
    {
      path: 'palette/behaviour/bring-focus',
      title: 'Learn about Bring Focus',
      description: 'Why you are asked to look, and what Take Me There does.',
      apps: ['livediagram'],
    },
    {
      path: 'collaboration/facilitator',
      title: 'Learn about the facilitator',
      description: 'Running a session, and asking everyone to look at one spot.',
      apps: ['livehuddle'],
    },
    {
      path: 'plan/bring-everyone-here',
      title: 'Learn about Bring Everyone Here',
      description: 'Asking everyone in the plan to look at one card.',
      apps: ['liveplanner'],
    },
  ],
  resources: [
    {
      path: 'canvas/element-indicators',
      title: 'Learn about an element’s resources',
      description: 'The links, notes, actions and comments an element carries.',
      apps: ['livediagram', 'livedocuments', 'livedesign'],
    },
    {
      path: 'collaboration/comments',
      title: 'Learn about comments',
      description: 'Threads, mentions and reactions on what you are working on.',
      apps: ['liveplanner'],
    },
  ],
} as const satisfies Record<string, readonly WorkbenchHelpArticle[]>;

export type WorkbenchHelpTopic = keyof typeof WORKBENCH_HELP;

/** The app this page belongs to, from its address; null with no page (a test, a prerender) or off the apps' sites. */
function appHere(): AppName | null {
  const origin = (globalThis as { window?: { location?: { origin?: string } } }).window?.location
    ?.origin;
  const site = origin ? appOfAnyOrigin(origin) : null;
  return site ? appOfSite(site) : null;
}

/** The topic's article for `app` (the app on show unless named): the first that applies to it, or with no app known
 *  the first. Null when none applies. */
export function workbenchHelpArticle(
  topic: WorkbenchHelpTopic,
  app: AppName | null = appHere(),
): WorkbenchHelpArticle | null {
  const list: readonly WorkbenchHelpArticle[] = WORKBENCH_HELP[topic];
  if (!app) return list[0] ?? null;
  return list.find((a) => a.apps.includes(app)) ?? null;
}

/** The address of an article in the app's own help. */
export function workbenchHelpHref(article: WorkbenchHelpArticle): string {
  return `/help/${article.path}/${article.hash ? `#${article.hash}` : ''}`;
}

/** Help's half of a header's Help and close pill, for a workbench surface: its topic's article in this app's help,
 *  or null where none applies (so the pill never holds an empty half). */
export function workbenchHelp(topic: WorkbenchHelpTopic, app?: AppName): ReactNode {
  const article = workbenchHelpArticle(topic, app);
  if (!article) return null;
  return (
    <HeaderHelpLink
      href={workbenchHelpHref(article)}
      title={article.title}
      description={article.description}
    />
  );
}
