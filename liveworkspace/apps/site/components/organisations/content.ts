import type { CaptureName } from './captures';

// The Organisations page's words (liveworkspace/docs/specs/010-site/site.md "Organisations"). Every claim is something
// built today and links to the help article (and section) that says so; organisations-content.test.ts holds each link
// to an article and a heading that exist, so a claim whose article moves or loses its section fails there.

const ORGANISATIONS = '/help/collaboration/teams/organisations/';

export const HELP = {
  organisations: ORGANISATIONS,
  roles: `${ORGANISATIONS}#roles`,
  page: `${ORGANISATIONS}#the-organisation-s-page`,
  bringingIn: `${ORGANISATIONS}#bringing-a-team-in`,
  logo: `${ORGANISATIONS}#the-organisation-s-logo`,
  restrict: `${ORGANISATIONS}#restrict-members`,
  pro: `${ORGANISATIONS}#pro-for-an-organisation`,
  aiInTeams: `${ORGANISATIONS}#ai-in-teams`,
  importPeople: '/help/collaboration/teams/import-people/',
  auditLog: '/help/collaboration/teams/audit-log/',
  teamKey: '/help/account-and-data/ai-keys/#add-a-key-to-a-space',
  teamData: '/help/account-and-data/download-your-data/#a-team-s-data',
  openSource: '/help/about/what-is-open-source/',
} as const;

export type Tint = 'sky' | 'violet' | 'emerald' | 'amber';

export type Capability = {
  key: string;
  eyebrow: string;
  title: string;
  text: string;
  points: readonly { text: string; href?: string }[];
  link: { label: string; href: string };
  capture: CaptureName;
  /** The window bar's caption, or none for a dialog drawn alone. */
  captureTitle?: string;
  alt: string;
  tint: Tint;
  /** Only where Pro is on in the build (Billing). */
  pro?: boolean;
};

export const CAPABILITIES: readonly Capability[] = [
  {
    key: 'teams',
    eyebrow: 'Teams',
    title: 'Every team, side by side.',
    text: 'The Teams tab lists every team in the organisation with its members and its admins. An organisation admin opens or enters any of them with a team admin’s rights, without being added. Members see the same directory and ask to join.',
    points: [
      { text: 'Enter any team as its organisation’s admin', href: HELP.roles },
      { text: 'Add a Team, or approve one asking to come in', href: HELP.bringingIn },
      { text: 'Merge two organisations into one', href: HELP.bringingIn },
      { text: 'A square logo for the organisation and each team', href: HELP.logo },
    ],
    link: { label: 'How organisations work', href: HELP.page },
    capture: 'teams',
    captureTitle: 'Harbour Studio · Teams',
    alt: 'The organisation’s Teams tab: six teams, each with its members, its admins, and Open or Enter.',
    tint: 'sky',
  },
  {
    key: 'people',
    eyebrow: 'People',
    title: 'Everyone in it, and who runs it.',
    text: 'People lists everyone in the organisation with the teams they are in. Make Admin and Remove Admin change who runs it, and it always keeps at least one admin. When a whole department joins, import them from a spreadsheet.',
    points: [
      { text: 'See every team each person is in', href: HELP.page },
      { text: 'An admin needn’t be in any team', href: HELP.roles },
      {
        text: 'Import From CSV, checked and reported before anything is saved',
        href: HELP.importPeople,
      },
    ],
    link: { label: 'Importing people from a CSV', href: HELP.importPeople },
    capture: 'csv',
    alt: 'Check the Import: seven people will be added, one team will be created and two rows will be skipped, each with its reason.',
    tint: 'violet',
  },
  {
    key: 'billing',
    eyebrow: 'Billing',
    title: 'Pro for the teams that need it.',
    text: 'One subscription pays for the teams you choose: All teams, or Chosen teams with Pro switched on team by team. Seats are counted once a person, so someone in three Pro teams is one seat.',
    points: [
      { text: 'All teams includes every team made later', href: HELP.pro },
      { text: 'A team already paying is never charged twice', href: HELP.pro },
      { text: 'The same price a member as any space on Pro', href: '/pricing' },
    ],
    link: { label: 'Pro for an organisation', href: HELP.pro },
    capture: 'billing',
    captureTitle: 'Harbour Studio · Billing',
    alt: 'The organisation’s Billing tab: one subscription, All teams or Chosen teams, and each team’s seats and cost.',
    tint: 'emerald',
    pro: true,
  },
  {
    key: 'ai',
    eyebrow: 'AI',
    title: 'AI on, or off, across every team.',
    text: 'AI in Teams turns every AI feature off in all of the organisation’s teams at once, and no model runs in their work, for anyone. A team that joins later takes it on. Where AI stays on, a space’s admins can give it its own Anthropic or OpenAI key.',
    points: [
      { text: 'One switch for the whole organisation', href: HELP.aiInTeams },
      { text: 'A team can turn AI off, never back on', href: HELP.aiInTeams },
      { text: 'A space’s own key, billed by its provider', href: HELP.teamKey },
    ],
    link: { label: 'AI in Teams', href: HELP.aiInTeams },
    capture: 'ai',
    alt: 'The AI in Teams dialog, with its one switch, AI in This Organisation’s Teams, turned off.',
    tint: 'amber',
  },
];

export type Safeguard = {
  key: string;
  title: string;
  text: string;
  where: string;
  href: string;
};

export const SAFEGUARDS: readonly Safeguard[] = [
  {
    key: 'domains',
    title: 'Allowed domains',
    text: 'Name your company’s email domains. Invitations, join links and requests to join are refused for any other address, with the reason.',
    where: 'Organisation ⋯ › Restrict Members',
    href: HELP.restrict,
  },
  {
    key: 'restricted',
    title: 'Restricted members',
    text: 'People already in whose address doesn’t match stay in, marked Outside your domains on People, so nobody is cut off by surprise.',
    where: 'People tab',
    href: HELP.restrict,
  },
  {
    key: 'approval',
    title: 'Join approval',
    text: 'Someone asking to join a team, or a team asking to move in, waits until an admin presses Approve, on Join Requests or in their Inbox.',
    where: 'Join Requests tab',
    href: HELP.page,
  },
  {
    key: 'audit',
    title: 'Audit log',
    text: 'Every change to the organisation, with who made it and when, kept for a year. Filter by person, event and dates, then Export CSV.',
    where: 'Audit Log tab',
    href: HELP.auditLog,
  },
  {
    key: 'export',
    title: 'Data export',
    text: 'A team’s admins download everything the team owns as one zip, and everyone can download all of their own work.',
    where: 'Settings › Your Data',
    href: HELP.teamData,
  },
  {
    key: 'open-source',
    title: 'Open source',
    text: 'Every app is MIT-licensed and its code is public: read how your data is handled, or run it yourself.',
    where: 'GitHub Repository',
    href: HELP.openSource,
  },
];
