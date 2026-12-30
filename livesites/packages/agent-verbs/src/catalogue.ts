// The verb catalogue (docs/specs/015-api/blueprints/cli.md "One catalogue"): every verb the CLI routes to, the
// resources they group under, and the aliases.

import type { Verb } from './define';
import { changesetLs, changesetRevert, changesetShow } from './verbs/changeset';
import {
  commentAdd,
  commentDelete,
  commentEdit,
  commentLs,
  commentReopen,
  commentReply,
  commentResolve,
} from './verbs/comment';
import { presenceClear, presenceSet } from './verbs/presence';
import { siteLs, siteItemView } from './verbs/site';
import {
  apiCall,
  authLogin,
  authLogout,
  authStatus,
  guide,
  skillInstall,
  skillPrint,
  telemetryOff,
  telemetryOn,
  exportAll,
  pull,
  tabRender,
  waitFor,
  watch,
} from './verbs/local';
import { iconSearch, templateLs, templateView } from './verbs/catalogues';
import { imageAdd, imageGet, imageLs, imageRm } from './verbs/image';
import { siteCreate, siteRename, siteRestore, siteRm, siteShare } from './verbs/lifecycle';
import { siteArchive, siteUnarchive } from './verbs/archive';
import { tabLs, tabView } from './verbs/tab';
import { tabStyle } from './verbs/tab-style';
import { siteModelVerbs } from './verbs/site-model';
import { workbenchOpen, workbenchPair } from './verbs/workbench';
import { folderCreate, folderLs } from './verbs/folder';
import { ruleVerbs } from './rules';

export const VERBS: readonly Verb[] = [
  siteLs,
  siteItemView,
  siteCreate,
  siteRename,
  siteShare,
  siteRm,
  siteRestore,
  siteArchive,
  siteUnarchive,
  ...siteModelVerbs,
  tabLs,
  tabView,
  tabRender,
  tabStyle,
  changesetLs,
  changesetShow,
  changesetRevert,
  commentLs,
  commentAdd,
  commentReply,
  commentResolve,
  commentReopen,
  commentEdit,
  commentDelete,
  presenceSet,
  presenceClear,
  templateLs,
  templateView,
  iconSearch,
  imageLs,
  imageAdd,
  imageRm,
  imageGet,
  guide,
  skillPrint,
  skillInstall,
  apiCall,
  authLogin,
  authStatus,
  authLogout,
  telemetryOn,
  telemetryOff,
  waitFor,
  watch,
  pull,
  exportAll,
  workbenchOpen,
  workbenchPair,
  folderLs,
  folderCreate,
  ...ruleVerbs,
] as Verb[];

export const RESOURCES: readonly { name: string; alias?: string; summary: string }[] = [
  {
    name: 'site',
    summary: 'Sites: find, read, change, publish, create, share and remove them',
  },
  { name: 'folder', summary: 'Folders: their paths and ids, and a new one' },
  { name: 'tab', summary: 'Tabs: their views, a picture and their style' },
  { name: 'changeset', summary: 'Changesets: what changed, by whom, and undoing one' },
  { name: 'comment', summary: 'Comment threads' },
  { name: 'presence', summary: 'What the agent is doing, shown on a tab' },
  { name: 'rule', summary: 'Automations rules: list, change, test and run them' },
  {
    name: 'workbench',
    summary: 'Workbenches: open a site in a developer tool, pair one',
  },
  { name: 'template', summary: 'Templates: the library, and one as a site view' },
  { name: 'icon', summary: 'Icons: find one for an item' },
  { name: 'image', summary: 'Images: the gallery a site shows pictures from; save one to a file' },
  { name: 'skill', summary: 'The agent skill file' },
  { name: 'auth', summary: 'Credentials' },
  { name: 'telemetry', summary: 'The usage count: on or off' },
];

// Top-level commands that are verbs without a resource word.
export const TOP_LEVEL = ['guide', 'api', 'wait', 'watch', 'pull', 'export'] as const;

// `doc` is the fork's word for a site, kept so habits from the other apps' CLIs still work.
export const RESOURCE_ALIASES: Readonly<Record<string, string>> = {
  doc: 'site',
};

// What the CLI no longer has, by verb, resource or command word: a site has one page tree in one tab
// (docs/specs/015-api/cli.md "One tab"), made of pages and sections, never of drawn elements ("No drawn elements"). Run
// anyway, each is refused in these words, never "unknown verb".
type Retired = { message: string; hint: string };
const ONE_TAB = 'A livesites site has one page tree in one tab';
const CHANGE_HINT = 'livesites site change --help';
const NO_ELEMENTS: Retired = {
  message:
    'A livesites site is made of pages and sections, not drawn elements; change it with livesites site change instead.',
  hint: CHANGE_HINT,
};
const NO_ELEMENT_VIEW: Retired = {
  message:
    'A livesites site is made of pages and sections, not drawn elements; read it with livesites site outline instead.',
  hint: 'livesites site outline --help',
};
export const RETIRED_VERBS: Readonly<Record<string, Retired>> = {
  'tab.add': {
    message: `${ONE_TAB}; add a page with livesites site change instead.`,
    hint: CHANGE_HINT,
  },
  'tab.rename': {
    message: `${ONE_TAB}, so a tab is never renamed on its own; rename the site with livesites site rename.`,
    hint: 'livesites site rename <site> <name>',
  },
  'tab.rm': {
    message: `${ONE_TAB}, so a tab is never deleted on its own; delete a page with livesites site change, or the site with livesites site rm.`,
    hint: CHANGE_HINT,
  },
  'tab.folder': {
    message: `${ONE_TAB}, so it has no tab folders to change.`,
    hint: 'livesites tab --help',
  },
  'tab.lint': NO_ELEMENT_VIEW,
  'tab.diff': NO_ELEMENT_VIEW,
  'changeset.apply': NO_ELEMENTS,
  edit: NO_ELEMENTS,
  push: NO_ELEMENTS,
  element: NO_ELEMENTS,
  el: NO_ELEMENTS,
  schema: NO_ELEMENTS,
  page: {
    message:
      'A livesites site no longer has wireframe pages; its own pages are changed with livesites site change.',
    hint: CHANGE_HINT,
  },
  component: {
    message:
      'A livesites site no longer has components made of elements; change its sections with livesites site change.',
    hint: CHANGE_HINT,
  },
};

export function verbById(id: string): Verb | undefined {
  return VERBS.find((v) => v.id === id);
}

// The verbs of a resource, in catalogue order.
export function verbsOf(resource: string): Verb[] {
  return VERBS.filter((v) => v.id.startsWith(`${resource}.`));
}

// The verbs a front door counts in its usage telemetry (`Cli·Used`): every one that reaches a host, except
// turning the count itself on or off.
export function countedVerbs(): Verb[] {
  return VERBS.filter((v) => !v.offline && !v.id.startsWith('telemetry.'));
}
