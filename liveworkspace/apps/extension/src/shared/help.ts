// The help centre sections the extension's drawers, sheets and panels link from their Help (extension.md
// "Accessibility and look"). The extension has no help of its own, so each is an absolute address on liveworkspace.app's
// help centre, a section of its Browser Extension article.

export type HelpArticle = {
  /** The article's path under /help/, with the section's anchor. */
  path: string;
  /** Help's name and tooltip. */
  title: string;
};

const HELP_ORIGIN = 'https://www.liveworkspace.app';
const ARTICLE = 'supported-devices/browser-extension/';

export const HELP = {
  sidePanel: { path: `${ARTICLE}#the-side-panel`, title: 'Learn about the Side Panel' },
  capture: { path: `${ARTICLE}#capture`, title: 'Learn about Capture' },
  newTab: { path: `${ARTICLE}#a-new-tab-page`, title: 'Learn about the New Tab Page' },
} satisfies Record<string, HelpArticle>;

export const helpHref = (help: HelpArticle) => `${HELP_ORIGIN}/help/${help.path}`;
