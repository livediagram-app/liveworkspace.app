// How a structure's pages look once made (docs/specs/030-knowledgebase/describe-to-set-up.md "The start screen",
// "Icons and covers"): an icon on each section and on each leaf whose title names a thing, and a cover on each
// top-level section and the first page. Calm by rule: one line-art icon per page from the page icon picker's Icons
// tab (never an emoji), one theme gradient per group (never a picture or an animation), so a structure reads as one.
import type { SetupStructure, StructureGroup, StructurePage } from './shape';

/** The theme gradient a group's structures take for their covers: light ones only, one to a group. */
export const GROUP_COVERS: Readonly<Record<StructureGroup, string>> = {
  team: 'theme-glow',
  engineering: 'theme-mist',
  product: 'theme-sorbet',
  support: 'theme-haze',
  operations: 'theme-dawn',
  community: 'theme-pastel',
  education: 'theme-glow',
  personal: 'theme-sorbet',
};

/** What a section with no rule of its own takes. */
export const SECTION_ICON = 'folder';

// First match wins, so the narrow rules stand before the broad ones. Each id is one the picker's Icons tab offers
// (structure-looks.test.ts holds that).
const ICON_RULES: readonly (readonly [RegExp, string])[] = [
  // Pages to copy, and briefs: what they are, before what they are about.
  [/\btemplates?\b/, 'copy'],
  [/\bbriefs?\b/, 'file-text'],
  [/\b(cv|cover letters?)\b/, 'file-text'],
  // Titles a broad rule below would give their section's icon, so siblings and parents stay apart.
  [/\bleadership meetings\b/, 'crown'],
  [/\bleadership\b/, 'crown'],
  [/\bteam meetings\b/, 'users'],
  [/\ball-hands\b/, 'megaphone'],
  [/\bmeeting notes\b/, 'pencil'],
  [/\bhow we decide\b/, 'scale'],
  [/\bdecision records?\b/, 'file-text'],
  [/\breversed\b/, 'refresh-cw'],
  [/\bcode style\b/, 'brush'],
  [/\bcode review\b/, 'eye'],
  [/\blibraries\b/, 'package'],
  [/\bquick start\b/, 'timer'],
  [/\bdeclaring\b/, 'flag'],
  [/\bduring an incident\b/, 'timer'],
  [/\bafter an incident\b/, 'refresh-cw'],
  [/\breporting an incident\b/, 'flag'],
  [/\brequesting access\b/, 'user-check'],
  [/\b(passwords?|sign-in)\b/, 'lock'],
  [/\baccount and billing\b/, 'credit-card'],
  [/\bideal customer\b/, 'target'],
  [/\bbuyer personas\b/, 'users'],
  [/\bselling tools\b/, 'tool'],
  [/\bchannels\b/, 'share-2'],
  [/\bpayroll\b/, 'banknote'],
  [/\bbudgets\b/, 'pie-chart'],
  [/\binvoicing customers\b/, 'send'],
  [/\bcontract review\b/, 'check-circle'],
  [/\bcontract register\b/, 'archive'],
  [/\bstandard agreements\b/, 'copy'],
  [/\bcompliance\b/, 'shield-check'],
  [/\bcompany metrics\b/, 'target'],
  [/\bproduct metrics\b/, 'activity'],
  [/\brevenue metrics\b/, 'dollar-sign'],
  [/\bdashboards?\b/, 'chart-line'],
  [/\bmethods\b/, 'clipboard'],
  [/\bclients\b/, 'handshake'],
  [/\bcase stud\w*\b/, 'trophy'],
  [/\bvolunteers\b/, 'handshake'],
  [/\bdonations\b/, 'gift'],
  [/\bfundraising events\b/, 'celebrate'],
  [/\btimeline\b/, 'hourglass'],
  [/^venue$/, 'building'],
  [/^planning$/, 'clipboard'],
  [/\bspeakers\b/, 'mic'],
  [/\bsyllabus\b/, 'map'],
  [/\bteaching notes\b/, 'lightbulb'],
  [/^teaching$/, 'presentation'],
  [/\blecture notes\b/, 'presentation'],
  [/\breading notes\b/, 'book-open'],
  [/\brequired training\b/, 'check-circle'],
  [/\baround the house\b/, 'sofa'],
  [/\bpatterns?\b/, 'merge'],
  [/\breleases?\b/, 'tag'],
  [/^pay$/, 'wallet'],
  [/\bdepartments?\b/, 'git-branch'],
  [/\b(first month)\b/, 'calendar-check'],
  [/\bstart here\b/, 'zap'],
  [/\bresponse plan\b/, 'clipboard'],
  [/\byear end\b/, 'calendar-check'],
  [/\bafter the event\b/, 'refresh-cw'],
  [/^leaving$/, 'door'],
  [/\bintegrations?\b/, 'link'],
  [/^guides$/, 'book-open'],
  [/^programmes$/, 'sprout'],
  [/\b(code of conduct|acceptable use)\b/, 'shield-check'],
  [/\b(data protection|consent)\b/, 'lock'],
  [/\bhealth scores?\b/, 'activity'],
  [/\bhistory\b/, 'clock'],
  [/\bon the day\b/, 'clock'],
  [/\bmeal plans?\b/, 'utensils'],
  [/\bpricing\b/, 'dollar-sign'],
  [/\b(invoicing|invoices?)\b/, 'receipt'],
  [/\busing the project\b/, 'package'],
  [/\b(about this library|library)\b/, 'book-open'],
  [/\bonboarding\b/, 'rocket'],
  [/\b(ideal customer|personas?)\b/, 'user'],
  [/\bour customers\b/, 'users'],
  [/\bdelivery\b/, 'package'],
  [/\bcontributing\b/, 'pull-request'],
  [/\bhow we work\b/, 'settings'],
  [/\b(playbooks?)\b/, 'clipboard'],
  [/\bfeatures\b/, 'sparkles'],
  [/\bpublishing\b/, 'newspaper'],
  [/\b(faq|frequently asked|questions|help center)\b/, 'help-circle'],
  [/\b(glossary|dictionary|vocabulary|data dictionary)\b/, 'book'],
  [/\b(release notes|news|announcements?|changelog)\b/, 'newspaper'],
  [/\b(troubleshooting|bugs?)\b/, 'bug-fixed'],
  [/\b(on-call|alerts?)\b/, 'bell'],
  [/\b(incidents?|emergenc\w+)\b/, 'alert-triangle'],
  [/\b(runbooks?|checklists?)\b/, 'clipboard'],
  [/\b(security|safety)\b/, 'shield'],
  [/\b(access|passwords?|permissions?)\b/, 'key'],
  [/\bprivacy\b/, 'lock'],
  [/\b(devices?|hardware)\b/, 'monitor'],
  [/\b(architecture|systems?|platforms?|foundations?)\b/, 'layers'],
  [/\b(infrastructure|servers?|hosting)\b/, 'server'],
  [/\b(data|database|analytics)\b/, 'database'],
  [/\b(api|development|code|libraries|engineering|reference)\b/, 'code'],
  [/\b(shipping|releases?|launch\w*|deploy\w*)\b/, 'rocket'],
  [/\b(components?)\b/, 'box'],
  [/\b(patterns?)\b/, 'layers'],
  [/\b(design|brand|palette)\b/, 'palette'],
  [/\b(roadmap|map)\b/, 'map'],
  [/\b(vision)\b/, 'eye'],
  [/\b(strategy|learning paths?)\b/, 'compass'],
  [/\b(goals?|objectives?|okrs?|mission|what i am looking for)\b/, 'goal'],
  [
    /\b(first week|first month|planning|plans?|timeline|schedule|programmes?|agenda|calendar)\b/,
    'calendar',
  ],
  [/\b(metrics|dashboards?|status|reports?|measuring|results|year end)\b/, 'bar-chart'],
  [/\b(analys[ei]s|insights?)\b/, 'lightbulb'],
  [/\b(retrospectives?)\b/, 'refresh-cw'],
  [/\b(meetings?|how we meet)\b/, 'presentation'],
  [/\b(decisions?)\b/, 'check-circle'],
  [/\b(actions?|tasks?|to-?dos?)\b/, 'check'],
  [/\b(research|studies|study|methods?)\b/, 'search'],
  [/\b(reading list|lessons?|journal)\b/, 'book-open'],
  [/\b(assignments?|notes?|my story)\b/, 'pencil'],
  [/\b(revision)\b/, 'refresh-cw'],
  [/\b(syllabus|policies|policy|rules|terms|paperwork|documents?)\b/, 'file-text'],
  [
    /\b(teaching|training|courses?|course catalogue|subjects?|education|academy|learning)\b/,
    'graduation-cap',
  ],
  [/\b(contracts?|legal|compliance|governance|ethics)\b/, 'scale'],
  [/\b(invoices?|payments?|billing|receipts?)\b/, 'receipt'],
  [/\b(fundrais\w*|donations?|savings)\b/, 'piggy-bank'],
  [
    /\b(pay|payroll|salary|budget\w*|spend\w*|expenses?|finances?|finance|pricing|costs?|money)\b/,
    'dollar-sign',
  ],
  [/\b(hiring|recruit\w*)\b/, 'user-plus'],
  [/\b(interviews?|feedback|messaging)\b/, 'message'],
  [/\b(benefits?|health|wellbeing|values)\b/, 'heart'],
  [/\b(time off|holiday|leave)\b/, 'calendar'],
  [/\b(growth|sales|selling)\b/, 'trending-up'],
  [/\b(marketing|channels?|campaigns?|promotion|communications?)\b/, 'megaphone'],
  [/\b(winning work|offers?)\b/, 'gift'],
  [/\b(clients?|projects?|case stud\w*|applications?|delivery|customers?)\b/, 'briefcase'],
  [/\b(account\w*|profile)\b/, 'user'],
  [
    /\b(people|teams?|staff|volunteers|members|participants|guests|leadership|who we are|contributors|community|networking|lab meetings|on the day)\b/,
    'users',
  ],
  [/\b(venue|logistics|offices?|location)\b/, 'map-pin'],
  [/\b(companies|company|departments?)\b/, 'building'],
  [/\b(recipes?|meal plans?)\b/, 'chef-hat'],
  [/\b(kitchen)\b/, 'utensils'],
  [/\b(shopping)\b/, 'cart'],
  [/\b(household|around the house|home)\b/, 'house'],
  [/\b(maintenance|tools?)\b/, 'tool'],
  [/\b(contacts?)\b/, 'phone'],
  [/\b(inbox)\b/, 'download'],
  [/\b(archive)\b/, 'archive'],
  [/\b(resources?|to try)\b/, 'bookmark'],
  [/\b(getting started|quick start|start here)\b/, 'zap'],
  [/\b(welcome|overview|introduction|about us)\b/, 'home'],
];

/** The icon a page of this title takes, when a rule names one. */
export function iconForTitle(title: string): string | undefined {
  const text = title.toLowerCase();
  return ICON_RULES.find(([rule]) => rule.test(text))?.[1];
}

/** What a top-level page takes when no rule names its title: a section the folder, a page a page. */
export const PAGE_ICON = 'file-text';

// A second icon for a title whose first is already taken at the top level, so no two top pages look alike.
const ALTERNATES: Readonly<Record<string, readonly string[]>> = {
  users: ['handshake', 'user-check'],
  user: ['user-check'],
  calendar: ['calendar-check', 'clock'],
  'dollar-sign': ['wallet', 'coins'],
  code: ['terminal'],
  briefcase: ['handshake'],
  'file-text': ['file', 'file-plus'],
  pencil: ['edit'],
  'graduation-cap': ['school'],
  house: ['home'],
  'bar-chart': ['chart-column'],
  megaphone: ['send'],
  search: ['eye'],
  layers: ['server'],
  presentation: ['chat'],
  'chef-hat': ['utensils'],
};

// The top level: every page an icon, none two alike where an alternate exists, so the tree's first column reads
// as one aligned list.
function topIcons(pages: readonly StructurePage[]): (string | undefined)[] {
  const taken = new Set<string>();
  return pages.map((page) => {
    const first = iconForTitle(page.title) ?? (page.pages.length > 0 ? SECTION_ICON : PAGE_ICON);
    const icon = [first, ...(ALTERNATES[first] ?? [])].find((id) => !taken.has(id)) ?? first;
    taken.add(icon);
    return icon;
  });
}

// A section's subpages: an icon on each only when every one has its own, unlike each other and the section's, so a
// list never mixes dressed and bare rows or repeats one glyph down a column. Otherwise they stay bare.
function subIcons(
  pages: readonly StructurePage[],
  parent: string | undefined,
): (string | undefined)[] {
  const icons = pages.map((page) => iconForTitle(page.title));
  const ok =
    icons.every((icon) => icon !== undefined && icon !== parent) &&
    new Set(icons).size === icons.length;
  return pages.map((page, at) =>
    ok ? icons[at] : page.pages.length > 0 ? SECTION_ICON : undefined,
  );
}

const looksOf = (
  pages: readonly StructurePage[],
  cover: string,
  parentIcon: string | undefined,
  top: boolean,
  isFirst: (page: StructurePage) => boolean,
): StructurePage[] => {
  const icons = top ? topIcons(pages) : subIcons(pages, parentIcon);
  return pages.map((page, at) => {
    const icon = icons[at];
    const section = page.pages.length > 0;
    const covered = top && (section || isFirst(page));
    return {
      ...page,
      ...(icon ? { icon } : {}),
      ...(covered ? { cover } : {}),
      pages: looksOf(page.pages, cover, icon, false, isFirst),
    };
  });
};

/** The structure with its pages' icons and covers set, group by group in one module's data. */
export function styleStructure(structure: SetupStructure): SetupStructure {
  const first = structure.pages[0];
  return {
    ...structure,
    pages: looksOf(
      structure.pages,
      GROUP_COVERS[structure.group],
      undefined,
      true,
      (page) => page === first,
    ),
  };
}
