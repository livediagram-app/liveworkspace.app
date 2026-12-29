// Project kits (liveworkspace/docs/specs/004-index/kits.md): the catalogue, read by the site to show the kits and by
// the index to make them, so both always agree on what a kit holds; the run's wire shapes and their readers; and the
// role a part's pass takes when its app does not offer the one chosen.

import { APP_LINK_LEVELS, INDEX_ID_MAX, LEVELS, type App, type Level } from './constants';

export const KIT_IDS = [
  'software-project',
  'product-launch',
  'team-workshop',
  'website-build',
  'business-launch',
  'event',
  'freelance-portfolio',
  'job-search',
  'course',
  'club-community',
  'study-project',
  'hiring',
] as const;
export type KitId = (typeof KIT_IDS)[number];

// The connected sections a kit's Site may show another part in (kits.md "Links between parts"): those whose link
// needs only the item, so the Site is connected the moment it is made. Each with the app it reads.
export const KIT_LINK_KINDS = {
  articles: 'livedocuments',
  docs: 'liveknowledge',
  deck: 'livedocuments',
  infographic: 'livedocuments',
} as const satisfies Record<string, App>;
export type KitLinkKind = keyof typeof KIT_LINK_KINDS;

// A part shown in another part: the slot it reads, the connected section that shows it, and how, in words ("as a
// slideshow"), for the piece's line.
export type KitPartLink = { slot: string; kind: KitLinkKind; as: string };

// One item a kit makes: its key within the kit, its app, the app's template (the kind `/new?template=` takes), its
// name, which follows the project's ("Apollo Plan"), a line saying what it is for, and the parts it shows.
export type KitPart = {
  slot: string;
  app: App;
  template: string;
  name: string;
  summary: string;
  links?: readonly KitPartLink[];
};

// The gallery's categories (kits.md "The catalogue"), in the order the page lists them after All.
export const KIT_CATEGORIES = [
  'Teams',
  'Business',
  'Events & Groups',
  'Learning & Careers',
] as const;
export type KitCategory = (typeof KIT_CATEGORIES)[number];

export type Kit = {
  id: KitId;
  title: string;
  summary: string;
  category: KitCategory;
  parts: readonly KitPart[];
};

// The most parts a kit has, and so the most items one run makes; every part is connected to every other both ways.
export const KIT_PARTS_MAX = 5;
// A project's name: it names the folder and starts every part's name, so it is held to an item title's length.
export const KIT_NAME_MAX = 60;
// The longest template kind a kit (or the apps' door) takes.
export const KIT_TEMPLATE_MAX = 100;

export const KITS: readonly Kit[] = [
  {
    id: 'software-project',
    title: 'Software Project',
    summary: 'Plan the work, draw the system, write the design and meet as a team.',
    category: 'Teams',
    parts: [
      {
        slot: 'plan',
        app: 'liveplanner',
        template: 'project-planner',
        name: 'Plan',
        summary: 'Milestones, tasks and owners on a board and a timeline.',
      },
      {
        slot: 'architecture',
        app: 'livediagram',
        template: 'system-architecture',
        name: 'Architecture',
        summary: 'The services, data stores and how they talk.',
      },
      {
        slot: 'design-doc',
        app: 'livedocuments',
        template: 'design-doc',
        name: 'Design Doc',
        summary: 'The problem, the approach and the trade-offs, written down.',
      },
      {
        slot: 'space',
        app: 'livehuddle',
        template: 'team-pod',
        name: 'Team Space',
        summary: 'A room to meet, pair and run stand-ups.',
      },
    ],
  },
  {
    id: 'product-launch',
    title: 'Product Launch',
    summary: 'Run the launch, tell its story, map the road ahead and put it on the web.',
    category: 'Teams',
    parts: [
      {
        slot: 'plan',
        app: 'liveplanner',
        template: 'product-launch',
        name: 'Launch Plan',
        summary: 'Every launch task, from beta to launch day.',
      },
      {
        slot: 'keynote',
        app: 'livedocuments',
        template: 'launch-keynote',
        name: 'Launch Keynote',
        summary: 'The six-slide story you tell on the day.',
      },
      {
        slot: 'roadmap',
        app: 'livediagram',
        template: 'roadmap',
        name: 'Roadmap',
        summary: 'What ships now, next and later.',
      },
      {
        slot: 'space',
        app: 'livehuddle',
        template: 'all-hands-hall',
        name: 'Launch Room',
        summary: 'A hall for the launch call and the all-hands.',
      },
      {
        slot: 'site',
        app: 'livesites',
        template: 'product-launch',
        name: 'Launch Site',
        summary: 'The product’s page, with specs and a pre-order.',
        links: [{ slot: 'keynote', kind: 'deck', as: 'as a slideshow' }],
      },
    ],
  },
  {
    id: 'team-workshop',
    title: 'Team Workshop',
    summary: 'Open with a deck, sort ideas together, look back and meet in one room.',
    category: 'Teams',
    parts: [
      {
        slot: 'deck',
        app: 'livedocuments',
        template: 'workshop-kickoff',
        name: 'Kick-off Deck',
        summary: 'The goals, the agenda and the ground rules.',
      },
      {
        slot: 'affinity',
        app: 'livediagram',
        template: 'affinity-map',
        name: 'Affinity Map',
        summary: 'Sticky notes sorted into themes together.',
      },
      {
        slot: 'retro',
        app: 'liveplanner',
        template: 'team-retro',
        name: 'Retro Board',
        summary: 'What went well, what didn’t and what to try.',
      },
      {
        slot: 'space',
        app: 'livehuddle',
        template: 'training-room',
        name: 'Workshop Room',
        summary: 'A room with a stage and tables for groups.',
      },
    ],
  },
  {
    id: 'website-build',
    title: 'Website Build',
    summary: 'Track the build, sketch every page, build the site and write the brief.',
    category: 'Business',
    parts: [
      {
        slot: 'board',
        app: 'liveplanner',
        template: 'kanban',
        name: 'Build Board',
        summary: 'Every task of the build, by stage.',
      },
      {
        slot: 'wireframes',
        app: 'livedesign',
        template: 'wireframe-website',
        name: 'Wireframes',
        summary: 'Each page sketched before it is built.',
      },
      // The website the wireframes become (kits.md "The catalogue"): livesites's Shiftwell site template, a whole
      // product site (features, pricing, customers, contact) that opens as a site, not on Start a Site.
      {
        slot: 'site',
        app: 'livesites',
        template: 'saas',
        name: 'Site',
        summary: 'A whole website with features, pricing and contact.',
      },
      {
        slot: 'brief',
        app: 'livedocuments',
        template: 'article',
        name: 'Site Brief',
        summary: 'Who the site is for and what it must do.',
      },
    ],
  },
  {
    id: 'business-launch',
    title: 'Business Launch',
    summary: 'Plan the opening, shape the model, set the brand and go online.',
    category: 'Business',
    parts: [
      {
        slot: 'plan',
        app: 'liveplanner',
        template: 'project-planner',
        name: 'Launch Plan',
        summary: 'Everything to do before you open, with dates.',
      },
      {
        slot: 'model',
        app: 'livediagram',
        template: 'business-model-canvas',
        name: 'Business Model',
        summary: 'Customers, offer, costs and income on one canvas.',
      },
      {
        slot: 'brand',
        app: 'livedesign',
        template: 'logo-brand-board',
        name: 'Brand Board',
        summary: 'Your logo, colours and type in one place.',
      },
      {
        slot: 'proposal',
        app: 'livedocuments',
        template: 'business-proposal',
        name: 'Proposal',
        summary: 'A proposal to win your first clients.',
      },
      {
        slot: 'site',
        app: 'livesites',
        template: 'consultancy',
        name: 'Website',
        summary: 'Your services, your approach and a way to get in touch.',
      },
    ],
  },
  {
    id: 'event',
    title: 'Event',
    summary: 'Plan the event, make the poster, open the doors online and in a Space.',
    category: 'Events & Groups',
    parts: [
      {
        slot: 'plan',
        app: 'liveplanner',
        template: 'event-planner',
        name: 'Event Plan',
        summary: 'Venue, speakers, suppliers and the run of the day.',
      },
      {
        slot: 'poster',
        app: 'livedocuments',
        template: 'event-poster',
        name: 'Event Poster',
        summary: 'A bold poster with the date, time and place.',
      },
      {
        slot: 'space',
        app: 'livehuddle',
        template: 'conference-venue',
        name: 'Event Space',
        summary: 'A venue with a stage and rooms for those online.',
      },
      {
        slot: 'site',
        app: 'livesites',
        template: 'event',
        name: 'Event Site',
        summary: 'The programme, the speakers, the venue and tickets.',
        links: [{ slot: 'poster', kind: 'infographic', as: 'framed' }],
      },
    ],
  },
  {
    id: 'freelance-portfolio',
    title: 'Freelance Portfolio',
    summary: 'Show your work, tell a client story, track leads and set your brand.',
    category: 'Business',
    parts: [
      {
        slot: 'site',
        app: 'livesites',
        template: 'designer',
        name: 'Portfolio Site',
        summary: 'Your work, about you and a way to hire you.',
        links: [{ slot: 'case-study', kind: 'articles', as: 'as a post' }],
      },
      {
        slot: 'case-study',
        app: 'livedocuments',
        template: 'case-study',
        name: 'Case Study',
        summary: 'A client story: the challenge, the work and the results.',
      },
      {
        slot: 'pipeline',
        app: 'liveplanner',
        template: 'sales-pipeline',
        name: 'Client Pipeline',
        summary: 'Every lead and quote, from first call to signed.',
      },
      {
        slot: 'brand',
        app: 'livedesign',
        template: 'logo-brand-board',
        name: 'Brand Board',
        summary: 'Your own logo, colours and type.',
      },
    ],
  },
  {
    id: 'job-search',
    title: 'Job Search',
    summary: 'Track every application, polish the CV, know your strengths and go online.',
    category: 'Learning & Careers',
    parts: [
      {
        slot: 'applications',
        app: 'liveplanner',
        template: 'kanban',
        name: 'Applications',
        summary: 'Each job from applied to offer, on one board.',
      },
      {
        slot: 'resume',
        app: 'livedocuments',
        template: 'resume',
        name: 'Résumé',
        summary: 'A one-page A4 CV ready to send.',
      },
      {
        slot: 'swot',
        app: 'livediagram',
        template: 'swot',
        name: 'Personal SWOT',
        summary: 'Your strengths and gaps, before the interview.',
      },
      {
        slot: 'site',
        app: 'livesites',
        template: 'cv',
        name: 'CV Site',
        summary: 'Your experience and projects at your own address.',
      },
    ],
  },
  {
    id: 'course',
    title: 'Course',
    summary: 'Write the lessons, teach with slides, keep the grades and meet the class.',
    category: 'Learning & Careers',
    parts: [
      {
        slot: 'lessons',
        app: 'liveknowledge',
        template: 'lesson-plan',
        name: 'Lesson Plans',
        summary: 'Each lesson’s aims, steps and resources.',
      },
      {
        slot: 'slides',
        app: 'livedocuments',
        template: 'class-lesson',
        name: 'Class Slides',
        summary: 'A lesson to teach from, with a check and homework.',
      },
      {
        slot: 'grades',
        app: 'liveplanner',
        template: 'grade-book',
        name: 'Grade Book',
        summary: 'Every student’s marks and averages.',
      },
      {
        slot: 'space',
        app: 'livehuddle',
        template: 'classroom',
        name: 'Classroom',
        summary: 'A classroom to teach live, with a board and desks.',
      },
      {
        slot: 'site',
        app: 'livesites',
        template: 'tutor',
        name: 'Course Site',
        summary: 'What you teach, how it works, prices and booking.',
        links: [
          { slot: 'lessons', kind: 'docs', as: 'as pages' },
          { slot: 'slides', kind: 'deck', as: 'as a slideshow' },
        ],
      },
    ],
  },
  {
    id: 'club-community',
    title: 'Club or Community',
    summary: 'Keep the members, send the news, meet up and welcome new people online.',
    category: 'Events & Groups',
    parts: [
      {
        slot: 'members',
        app: 'liveplanner',
        template: 'contact-list',
        name: 'Members',
        summary: 'Everyone’s details in one shared list.',
      },
      {
        slot: 'newsletter',
        app: 'livedocuments',
        template: 'newsletter',
        name: 'Newsletter',
        summary: 'The month’s news, what’s on and a story to lead.',
      },
      {
        slot: 'space',
        app: 'livehuddle',
        template: 'networking-mixer',
        name: 'Meeting Space',
        summary: 'A place to meet between get-togethers.',
      },
      {
        slot: 'site',
        app: 'livesites',
        template: 'club',
        name: 'Club Site',
        summary: 'What you do, when you meet and how to join.',
        links: [{ slot: 'newsletter', kind: 'articles', as: 'as a post' }],
      },
    ],
  },
  {
    id: 'study-project',
    title: 'Study Project',
    summary: 'Plan your study, write it up, map the ideas and work together.',
    category: 'Learning & Careers',
    parts: [
      {
        slot: 'planner',
        app: 'liveplanner',
        template: 'study-planner',
        name: 'Study Planner',
        summary: 'Deadlines, reading and revision, week by week.',
      },
      {
        slot: 'report',
        app: 'livedocuments',
        template: 'research-report',
        name: 'Research Report',
        summary: 'The method, the findings and every source.',
      },
      {
        slot: 'map',
        app: 'livediagram',
        template: 'concept-map',
        name: 'Concept Map',
        summary: 'How the ideas you are learning connect.',
      },
      {
        slot: 'space',
        app: 'livehuddle',
        template: 'focus-library',
        name: 'Study Room',
        summary: 'A quiet room to study together.',
      },
    ],
  },
  {
    id: 'hiring',
    title: 'Hiring',
    summary: 'Track the candidates, interview them and welcome whoever joins.',
    category: 'Teams',
    parts: [
      {
        slot: 'pipeline',
        app: 'liveplanner',
        template: 'hiring-pipeline',
        name: 'Hiring Pipeline',
        summary: 'Every candidate from applied to offer.',
      },
      {
        slot: 'handbook',
        app: 'liveknowledge',
        template: 'onboarding-handbook',
        name: 'Onboarding Handbook',
        summary: 'The first week, who to ask, the tools and pay.',
      },
      {
        slot: 'plan',
        app: 'livediagram',
        template: 'onboarding-plan',
        name: '30-60-90 Plan',
        summary: 'What a new joiner does in their first three months.',
      },
      {
        slot: 'space',
        app: 'livehuddle',
        template: 'interview-suite',
        name: 'Interview Suite',
        summary: 'Rooms to interview in, and to wait in.',
      },
    ],
  },
];

export const isKitId = (value: unknown): value is KitId =>
  typeof value === 'string' && (KIT_IDS as readonly string[]).includes(value);

export const kitById = (id: KitId): Kit => KITS.find((kit) => kit.id === id)!;

// The parts of every kit that one app makes, for the app's own catalogue test.
export const kitPartsOf = (app: App): KitPart[] =>
  KITS.flatMap((kit) => kit.parts.filter((part) => part.app === app));

// A part's name in a project: "<project> <part>".
export const kitPartTitle = (project: string, part: KitPart): string => `${project} ${part.name}`;

// A kit as an environment offers it (kits.md "Held apps"): its parts whose app is listed there (`listed`, the
// environment's `isListedApp`), so a kit never makes or names an app held there.
export const kitOffered = (kit: Kit, listed: (app: App) => boolean): Kit => ({
  ...kit,
  parts: kit.parts.filter((part) => listed(part.app)),
});

// The parts a run makes: the pieces named (by slot), in the kit's order, or every part when none are.
export const kitPieces = (kit: Kit, pieces?: readonly string[]): KitPart[] =>
  pieces ? kit.parts.filter((part) => pieces.includes(part.slot)) : [...kit.parts];

// A part's links to parts among `parts` (the run's pieces): a link to a part left out is dropped (kits.md "Links
// between parts").
export const kitLinksAmong = (part: KitPart, parts: readonly KitPart[]): KitPartLink[] =>
  (part.links ?? []).filter((link) => parts.some((p) => p.slot === link.slot));

// The role a part's pass gives: the one chosen when its app offers it, else the nearest offered role below it, else
// the least it offers (livehuddle has no Viewer, so a Viewer kit's Space opens to Participants).
export function kitPassLevel(app: App, level: Level): Level {
  const offered = APP_LINK_LEVELS[app];
  if (offered.includes(level)) return level;
  const below = LEVELS.slice(0, LEVELS.indexOf(level)).reverse();
  return below.find((l) => offered.includes(l)) ?? LEVELS.find((l) => offered.includes(l))!;
}

// ---------- The run on the wire ---------------------------------------------------------------------------------

// `POST /kits`: a kit to start, or (with `folderId` and `made`) to finish, at a role, under a project name.
export type KitStartInput = {
  kit: KitId;
  level: Level;
  name: string;
  // The parts to make, by slot (kits.md "Limits"); absent, every part the environment offers.
  pieces?: string[];
  // A retry's: the folder the first run made, and what it made, by slot.
  folderId?: string;
  made?: Record<string, string>;
};

// One part as the run left it: its item, or null when it could not be made.
export type KitPartState = { slot: string; app: App; itemId: string | null };

export type KitRun = {
  folderId: string;
  parts: KitPartState[];
  // The connections among the made parts this run made, and those it could not.
  connections: { made: number; failed: number };
  // Every part made and every connection standing.
  complete: boolean;
};

// `POST /kits/remove`: everything a run made, deleted for good, and its folder when nothing else is in it.
export type KitRemoveInput = { folderId: string; made: Record<string, string> };

const isId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= INDEX_ID_MAX;

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

// A run's made items, by slot: only the kit's slots, each an id; anything else refuses the body.
function readMade(value: unknown, slots: readonly string[]): Record<string, string> | null {
  if (!isObject(value)) return null;
  const made: Record<string, string> = {};
  for (const [slot, id] of Object.entries(value)) {
    if (!slots.includes(slot) || !isId(id)) return null;
    made[slot] = id;
  }
  return made;
}

// A run's pieces: one or more of the kit's slots, none twice, in the kit's order; anything else refuses the body.
function readPieces(value: unknown, slots: readonly string[]): string[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > slots.length) return null;
  if (!value.every((slot) => typeof slot === 'string' && slots.includes(slot))) return null;
  if (new Set(value).size !== value.length) return null;
  return slots.filter((slot) => value.includes(slot));
}

export function readKitStartInput(value: unknown): KitStartInput | null {
  if (!isObject(value) || !isKitId(value.kit)) return null;
  const level = value.level;
  if (typeof level !== 'string' || !(LEVELS as readonly string[]).includes(level)) return null;
  const name = typeof value.name === 'string' ? value.name.trim() : '';
  if (!name || name.length > KIT_NAME_MAX) return null;
  const slots = kitById(value.kit).parts.map((p) => p.slot);
  const pieces = value.pieces === undefined ? undefined : readPieces(value.pieces, slots);
  if (pieces === null) return null;
  const input: KitStartInput = {
    kit: value.kit,
    level: level as Level,
    name,
    ...(pieces ? { pieces } : {}),
  };
  if (value.folderId === undefined && value.made === undefined) return input;
  if (!isId(value.folderId)) return null;
  const made = readMade(value.made ?? {}, pieces ?? slots);
  if (!made) return null;
  return { ...input, folderId: value.folderId, made };
}

export function readKitRemoveInput(value: unknown): KitRemoveInput | null {
  if (!isObject(value) || !isId(value.folderId)) return null;
  const slots = KITS.flatMap((kit) => kit.parts.map((p) => p.slot));
  const made = readMade(value.made, slots);
  if (!made || Object.keys(made).length > KIT_PARTS_MAX) return null;
  return { folderId: value.folderId, made };
}
