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
import { designLs, designView } from './verbs/design';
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
  push,
  tabRender,
  waitFor,
  watch,
} from './verbs/local';
import { iconSearch, schemaView, templateLs, templateView } from './verbs/catalogues';
import { imageAdd, imageGet, imageLs, imageRm } from './verbs/image';
import { changesetApply, elementVerbs, tabDiff } from './verbs/edit';
import {
  designCreate,
  designRename,
  designRestore,
  designRm,
  designShare,
} from './verbs/lifecycle';
import { designArchive, designUnarchive } from './verbs/archive';
import { tabLint, tabLs, tabView } from './verbs/tab';
import { tabStyle } from './verbs/tab-style';
import { pagesVerbs } from './verbs/pages';
import { siteModelVerbs } from './verbs/site-model';
import { workbenchOpen, workbenchPair } from './verbs/workbench';
import { folderCreate, folderLs } from './verbs/folder';
import { ruleVerbs } from './rules';
import { componentVerbs } from './verbs/component';

export const VERBS: readonly Verb[] = [
  designLs,
  designView,
  designCreate,
  designRename,
  designShare,
  designRm,
  designRestore,
  designArchive,
  designUnarchive,
  ...siteModelVerbs,
  tabLs,
  tabView,
  tabLint,
  tabRender,
  tabDiff,
  tabStyle,
  ...elementVerbs,
  ...componentVerbs,
  ...pagesVerbs,
  changesetApply,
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
  schemaView,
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
  push,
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
  { name: 'tab', summary: 'Tabs: their views, their lint, and what changed' },
  { name: 'element', alias: 'el', summary: 'Elements: one edit operation a call' },
  { name: 'component', summary: 'Components: list, make and change mains' },
  { name: 'page', summary: 'Pages: the pages of a site' },
  { name: 'changeset', summary: 'Changesets: what changed, by whom, and undoing one' },
  { name: 'comment', summary: 'Comment threads' },
  { name: 'presence', summary: 'What the agent is doing, shown on a tab' },
  { name: 'rule', summary: 'Automations rules: list, change, test and run them' },
  {
    name: 'workbench',
    summary: 'Workbenches: open a site in a developer tool, pair one',
  },
  { name: 'template', summary: 'Templates: the library, and one as an outline' },
  { name: 'icon', summary: 'Icons: find one for iconId=' },
  { name: 'image', summary: 'Images: the gallery imageId= takes; save one to a file' },
  { name: 'skill', summary: 'The agent skill file' },
  { name: 'auth', summary: 'Credentials' },
  { name: 'telemetry', summary: 'The usage count: on or off' },
];

// Top-level commands that are verbs without a resource word.
export const TOP_LEVEL = ['guide', 'api', 'wait', 'watch', 'pull', 'push', 'export'] as const;

// `design` and `doc` are the fork's words for a site, kept so older scripts and habits still work.
export const RESOURCE_ALIASES: Readonly<Record<string, string>> = {
  design: 'site',
  doc: 'site',
  el: 'element',
};

// The verbs a site no longer has (docs/specs/015-api/cli.md "One tab"): a site has one page tree in one tab, so no
// command makes, renames, files or deletes a tab. Run anyway, each is refused in these words, never "unknown verb".
const ONE_TAB = 'A livesites site has one page tree in one tab';
export const RETIRED_VERBS: Readonly<Record<string, { message: string; hint: string }>> = {
  'tab.add': {
    message: `${ONE_TAB}; add a page with livesites page set instead.`,
    hint: 'livesites page --help',
  },
  'tab.rename': {
    message: `${ONE_TAB}, so a tab is never renamed on its own; rename the site with livesites site rename.`,
    hint: 'livesites site rename <site> <name>',
  },
  'tab.rm': {
    message: `${ONE_TAB}, so a tab is never deleted on its own; delete a page with livesites page set, or the site with livesites site rm.`,
    hint: 'livesites page --help',
  },
  'tab.folder': {
    message: `${ONE_TAB}, so it has no tab folders to change.`,
    hint: 'livesites tab --help',
  },
};

// Command words that name one verb directly.
export const COMMAND_ALIASES: Readonly<Record<string, string>> = {
  edit: 'changeset.apply',
  schema: 'schema.view',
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
