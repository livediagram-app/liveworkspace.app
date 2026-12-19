// Add Widget's gallery (liveworkspace/docs/specs/004-index/one-explorer.md "Widgets you add"): every widget the set
// holds, in four named categories, each with its icon and a small picture of what it shows, drawn on the gallery
// pickers' stage (@liveworkspace/ui/tile-picker, as Add an Action's tiles are). Which tiles a place offers, and the
// state each wears (Added, at its limit, how many are in, a choice to make next), comes from the caller: this file
// only knows what each widget looks like and where it sits. Decoration only: every picture is aria-hidden.

import type { ComponentType, ReactNode } from 'react';
import { PANEL, TONES, TileStage, type SceneTone } from '@liveworkspace/ui/tile-picker/tile-scene';
import {
  AskIcon,
  AtSignIcon,
  CardIcon,
  ClockIcon,
  CommentIcon,
  EyeIcon,
  FolderOpenIcon,
  FormIcon,
  ImageIcon,
  ItemIcon,
  LinkIcon,
  SparkleIcon,
  TeamIcon,
  TrashIcon,
  VideoIcon,
  ZapIcon,
} from '../../ui/icons';
import { PinIcon } from './home-icons';

/** The gallery's categories, in the order they show. */
export const WIDGET_GROUPS = [
  // The editors' panel's widgets about the item open there, listed first where they are offered (one-explorer.md "The
  // editors' panel: a mini dashboard").
  { id: 'item', name: 'This Item' },
  { id: 'work', name: 'Your Work' },
  { id: 'files', name: 'Files and Knowledge' },
  { id: 'people', name: 'People and Activity' },
  { id: 'space', name: 'Sharing and Storage' },
] as const;
export type WidgetGroupId = (typeof WIDGET_GROUPS)[number]['id'];

/** Every widget Add Widget can offer: Home's added kinds and a space Dashboard's own cards. */
export type GalleryWidget =
  | 'comments-here'
  | 'here-now'
  | 'recent'
  | 'cards'
  | 'waiting'
  | 'due'
  | 'forms'
  | 'automations'
  | 'folder'
  | 'knowledge'
  | 'changed'
  | 'pinned'
  | 'used'
  | 'images'
  | 'live'
  | 'activity'
  | 'calls'
  | 'people'
  | 'links'
  | 'trash'
  | 'storage'
  | 'pro';

type IconType = ComponentType<{ size?: number }>;

const GROUP_TONE: Record<WidgetGroupId, SceneTone> = {
  item: 'red',
  work: 'violet',
  files: 'blue',
  people: 'emerald',
  space: 'orange',
};

/** Where each widget sits and its icon, in the order each category lists them. */
export const WIDGET_LOOK: Readonly<
  Record<GalleryWidget, { group: WidgetGroupId; icon: IconType }>
> = {
  'comments-here': { group: 'item', icon: CommentIcon },
  'here-now': { group: 'item', icon: EyeIcon },
  cards: { group: 'work', icon: CardIcon },
  waiting: { group: 'work', icon: AtSignIcon },
  due: { group: 'work', icon: ClockIcon },
  forms: { group: 'work', icon: FormIcon },
  automations: { group: 'work', icon: ZapIcon },
  folder: { group: 'files', icon: FolderOpenIcon },
  knowledge: { group: 'files', icon: AskIcon },
  recent: { group: 'files', icon: ClockIcon },
  changed: { group: 'files', icon: ItemIcon },
  pinned: { group: 'files', icon: PinIcon },
  used: { group: 'files', icon: ClockIcon },
  images: { group: 'files', icon: ImageIcon },
  live: { group: 'people', icon: ZapIcon },
  activity: { group: 'people', icon: ClockIcon },
  calls: { group: 'people', icon: VideoIcon },
  people: { group: 'people', icon: TeamIcon },
  links: { group: 'space', icon: LinkIcon },
  trash: { group: 'space', icon: TrashIcon },
  storage: { group: 'space', icon: ImageIcon },
  pro: { group: 'space', icon: SparkleIcon },
};
const ORDER = Object.keys(WIDGET_LOOK) as GalleryWidget[];

export const isGalleryWidget = (id: string): id is GalleryWidget => id in WIDGET_LOOK;

/** The widgets in gallery order: each category's in turn. */
export const galleryOrder = (ids: readonly GalleryWidget[]): GalleryWidget[] =>
  [...ids].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));

/** A widget's icon, in its category's well (as Add an Action's step tiles wear theirs). */
export function WidgetIcon({ id }: { id: GalleryWidget }) {
  const look = WIDGET_LOOK[id];
  const Icon = look.icon;
  return (
    <span
      aria-hidden
      className={`inline-flex size-6 shrink-0 items-center justify-center rounded-md ${TONES[GROUP_TONE[look.group]].soft}`}
    >
      <Icon size={13} />
    </span>
  );
}

/** A widget's picture: its category's stage with a small drawing of what the widget shows. */
export function WidgetScene({ id }: { id: GalleryWidget }) {
  const tone = TONES[GROUP_TONE[WIDGET_LOOK[id].group]];
  return (
    <TileStage tone={tone}>
      <span data-widget-scene={id} className="relative flex items-center justify-center gap-2">
        {SCENES[id](tone)}
      </span>
    </TileStage>
  );
}

type Tone = (typeof TONES)[SceneTone];

// The drawing's pieces: a line of text, a face, a dot.
const Bar = ({
  w,
  className = 'bg-slate-200 dark:bg-slate-600',
}: {
  w: string;
  className?: string;
}) => <span className={`block h-1.5 rounded-full ${w} ${className}`} />;
const Face = ({ className }: { className: string }) => (
  <span
    className={`block size-4 rounded-full ring-2 ring-white dark:ring-slate-800 ${className}`}
  />
);
const FACES = [
  'bg-rose-300 dark:bg-rose-400',
  'bg-sky-300 dark:bg-sky-400',
  'bg-amber-300 dark:bg-amber-400',
  'bg-emerald-300 dark:bg-emerald-400',
];

/** A panel of rows, each a dot (or a face) and a line or two. */
function Rows({ tone, lead, n = 3 }: { tone: Tone; lead: 'dot' | 'face'; n?: number }) {
  return (
    <span className={`${PANEL} flex w-28 flex-col gap-1.5 p-2`}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {lead === 'face' ? (
            <span className={`block size-3 shrink-0 rounded-full ${FACES[i % FACES.length]}`} />
          ) : (
            <span
              className={`block size-1.5 shrink-0 rounded-full ${i === 0 ? tone.dot : 'bg-slate-300 dark:bg-slate-500'}`}
            />
          )}
          <Bar w={i === 0 ? 'w-16' : i === 1 ? 'w-12' : 'w-14'} />
        </span>
      ))}
    </span>
  );
}

const SCENES: Record<GalleryWidget, (tone: Tone) => ReactNode> = {
  // Comments Here: a thread on the open item, its reply count beside it.
  'comments-here': (tone) => (
    <span className={`${PANEL} relative flex w-28 items-start gap-1.5 p-2`}>
      <span className={`block size-4 shrink-0 rounded-full ${FACES[1]}`} />
      <span className="flex flex-col gap-1">
        <Bar w="w-14" />
        <Bar w="w-10" />
      </span>
      <span
        className={`absolute -top-2 -right-2 rounded-full px-1.5 text-[8px] font-bold leading-4 ${tone.solid}`}
      >
        <span className="text-optical-centre">2</span>
      </span>
    </span>
  ),
  // Here Now: the open item, the faces of who is in it now.
  'here-now': (tone) => (
    <span className={`${PANEL} flex items-center gap-2 px-2 py-1.5`}>
      <span className={`block size-2.5 rounded-full ${tone.dot}`} />
      <Bar w="w-10" />
      <span className="flex -space-x-1.5">
        <Face className={FACES[2]!} />
        <Face className={FACES[3]!} />
        <Face className={FACES[0]!} />
      </span>
    </span>
  ),
  // Recent: what you opened last, the newest on top.
  recent: (tone) => <Rows tone={tone} lead="dot" />,
  // My Cards: two cards assigned to you, the front one due.
  cards: (tone) => (
    <>
      <span className={`${PANEL} flex w-20 -rotate-3 flex-col gap-1 p-1.5`}>
        <span className={`w-fit rounded px-1 text-[8px] font-bold leading-3 ${tone.soft}`}>
          WI-12
        </span>
        <Bar w="w-14" />
        <Bar w="w-10" />
      </span>
      <span className={`${PANEL} flex w-20 rotate-2 flex-col gap-1 p-1.5`}>
        <span className={`w-fit rounded px-1 text-[8px] font-bold leading-3 ${tone.soft}`}>
          WI-14
        </span>
        <Bar w="w-12" />
        <span
          className={`w-fit rounded-full px-1.5 text-[8px] font-semibold leading-3 ${tone.solid}`}
        >
          <span className="text-optical-centre">Due today</span>
        </span>
      </span>
    </>
  ),
  // Waiting on Me: a comment with your name in it.
  waiting: (tone) => (
    <span className={`${PANEL} relative flex w-28 items-start gap-1.5 p-2`}>
      <span className={`block size-4 shrink-0 rounded-full ${FACES[0]}`} />
      <span className="flex flex-col gap-1">
        <span className={`text-[9px] font-bold leading-3 ${tone.label}`}>@you</span>
        <Bar w="w-14" />
        <Bar w="w-10" />
      </span>
      <span
        className={`absolute -top-1.5 -right-1.5 block size-3 rounded-full ring-2 ring-white dark:ring-slate-800 ${tone.dot}`}
      />
    </span>
  ),
  // Due Soon: the week, today marked and one day past.
  due: (tone) => (
    <span className={`${PANEL} flex flex-col gap-1 p-2`}>
      <Bar w="w-10" className={tone.dot} />
      <span className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: 7 }, (_, i) => (
          <span
            key={i}
            className={`block size-3 rounded-[3px] ${
              i === 1
                ? 'bg-red-400 dark:bg-red-500'
                : i === 3
                  ? tone.dot
                  : 'bg-slate-100 dark:bg-slate-700'
            }`}
          />
        ))}
      </span>
    </span>
  ),
  // Form Responses: a form, a new answer arriving.
  forms: (tone) => (
    <span className={`${PANEL} relative flex w-24 flex-col gap-1 p-2`}>
      <Bar w="w-10" className={tone.dot} />
      <span className="block h-3 rounded border border-slate-200 dark:border-slate-600" />
      <span className="block h-3 rounded border border-slate-200 dark:border-slate-600" />
      <span
        className={`absolute -top-2 -right-3 rounded-full px-1.5 text-[8px] font-bold leading-4 ${tone.solid}`}
      >
        <span className="text-optical-centre">3 new</span>
      </span>
    </span>
  ),
  // Automations: a rule's bolt, and what it told you.
  automations: (tone) => (
    <>
      <span className={`flex size-7 items-center justify-center rounded-full ${tone.solid}`}>
        <ZapIcon size={14} />
      </span>
      <span className={`block h-px w-4 ${tone.dot}`} />
      <Rows tone={tone} lead="dot" n={2} />
    </>
  ),
  // Folder: an open folder, its newest items peeking out.
  folder: (tone) => (
    <span className="relative flex h-12 w-24 items-end justify-center">
      <span className={`${PANEL} absolute top-0 left-3 h-9 w-7 -rotate-6`} />
      <span className={`${PANEL} absolute top-0 left-9 h-9 w-7`} />
      <span className={`${PANEL} absolute top-0 left-15 h-9 w-7 rotate-6`} />
      <svg viewBox="0 0 96 32" className={`relative h-8 w-24 ${tone.label}`} aria-hidden>
        <path
          d="M2 6a4 4 0 0 1 4-4h22l6 6h56a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z"
          fill="currentColor"
          opacity="0.9"
        />
      </svg>
    </span>
  ),
  // Ask Knowledge: a search over a knowledgebase, a verified page answering.
  knowledge: (tone) => (
    <span className="flex w-32 flex-col gap-1">
      <span className={`${PANEL} flex items-center gap-1.5 px-2 py-1`}>
        <svg
          viewBox="0 0 12 12"
          className={`size-2.5 ${tone.label}`}
          aria-hidden
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <circle cx="5" cy="5" r="3.2" />
          <path d="m7.5 7.5 3 3" strokeLinecap="round" />
        </svg>
        <Bar w="w-14" />
      </span>
      <span className={`${PANEL} flex items-center gap-1.5 px-2 py-1`}>
        <svg viewBox="0 0 12 12" className="size-2.5 text-emerald-500" aria-hidden>
          <circle cx="6" cy="6" r="6" fill="currentColor" />
          <path
            d="m3.5 6.2 1.7 1.7 3.3-3.6"
            fill="none"
            stroke="white"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <Bar w="w-16" />
      </span>
    </span>
  ),
  // Recently Changed: files and the faces that changed them.
  changed: (tone) => <Rows tone={tone} lead="face" />,
  // Pinned: cards fanned, a pin in the front one.
  pinned: (tone) => (
    <span className="relative flex items-center">
      <span className={`${PANEL} block h-10 w-8 -rotate-12`} />
      <span className={`${PANEL} -ml-3 block h-10 w-8`} />
      <span
        className={`${PANEL} -ml-3 flex h-10 w-8 rotate-12 items-start justify-center pt-1 ${tone.label}`}
      >
        <PinIcon size={12} />
      </span>
    </span>
  ),
  // Most Used: two weeks of opens, the busiest day standing tallest.
  used: (tone) => (
    <span className={`${PANEL} flex items-end gap-0.5 px-2 pt-2 pb-1.5`}>
      {[3, 5, 2, 6, 4, 9, 5, 3, 7, 4].map((h, i) => (
        <span
          key={i}
          style={{ height: `${h * 3}px` }}
          className={`block w-1.5 rounded-sm ${h === 9 ? tone.dot : 'bg-slate-200 dark:bg-slate-600'}`}
        />
      ))}
    </span>
  ),
  // Most Used Images: three pictures, one in front.
  images: (tone) => (
    <span className="flex items-center">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`${PANEL} -ml-2 block h-10 w-12 overflow-hidden p-0.5 first:ml-0 ${i === 1 ? 'z-10 -translate-y-1' : ''}`}
        >
          <svg viewBox="0 0 44 36" className="block size-full rounded-md" aria-hidden>
            <rect width="44" height="36" className="fill-sky-100 dark:fill-sky-900" />
            <circle cx="32" cy="10" r="4" className="fill-amber-300" />
            <path d="M0 36 14 18l10 10 6-6 14 14z" className={`fill-current ${tone.label}`} />
          </svg>
        </span>
      ))}
    </span>
  ),
  // Live Now: a file being worked on this minute, its people beside it.
  live: (tone) => (
    <span className={`${PANEL} flex items-center gap-2 px-2 py-1.5`}>
      <span className="relative flex size-2.5">
        <span
          className={`absolute inset-0 rounded-full opacity-40 motion-safe:animate-ping ${tone.dot}`}
        />
        <span className={`relative block size-2.5 rounded-full ${tone.dot}`} />
      </span>
      <Bar w="w-10" />
      <span className="flex -space-x-1.5">
        <Face className={FACES[0]!} />
        <Face className={FACES[1]!} />
      </span>
    </span>
  ),
  // Activity: a timeline of edits, comments and shares.
  activity: (tone) => (
    <span className={`${PANEL} relative flex w-28 flex-col gap-1.5 p-2 pl-4`}>
      <span className="absolute top-2.5 bottom-2.5 left-[9px] w-px bg-slate-200 dark:bg-slate-600" />
      {['w-14', 'w-16', 'w-11'].map((w, i) => (
        <span key={w} className="relative flex items-center gap-1.5">
          <span
            className={`absolute -left-[9px] block size-1.5 rounded-full ${i === 0 ? tone.dot : 'bg-slate-300 dark:bg-slate-500'}`}
          />
          <Bar w={w} />
        </span>
      ))}
    </span>
  ),
  // Calls: a call going on, two faces in it, and Join.
  calls: (tone) => (
    <span className={`${PANEL} flex items-center gap-1.5 p-1.5`}>
      <span className="grid grid-cols-2 gap-0.5 rounded-md bg-slate-800 p-0.5 dark:bg-slate-900">
        <span className={`block size-5 rounded ${FACES[2]}`} />
        <span className={`block size-5 rounded ${FACES[1]}`} />
      </span>
      <span className={`rounded-full px-2 text-[9px] font-bold leading-4 ${tone.solid}`}>
        <span className="text-optical-centre">Join</span>
      </span>
    </span>
  ),
  // People: the team's faces.
  people: () => (
    <span className="flex -space-x-2">
      {FACES.map((f) => (
        <span
          key={f}
          className={`block size-7 rounded-full ring-2 ring-white dark:ring-slate-800 ${f}`}
        />
      ))}
    </span>
  ),
  // Shared by Link: a link open to anyone, a globe beside it.
  links: (tone) => (
    <span className={`${PANEL} flex items-center gap-1.5 px-2 py-1.5`}>
      <span className={`flex size-5 items-center justify-center rounded-full ${tone.soft}`}>
        <LinkIcon size={11} />
      </span>
      <Bar w="w-12" />
      <span className={`rounded-full px-1.5 text-[8px] font-bold leading-4 ${tone.solid}`}>
        <span className="text-optical-centre">Anyone</span>
      </span>
    </span>
  ),
  // Trash: the bin, and the days before it empties.
  trash: (tone) => (
    <>
      <span className={`flex size-9 items-center justify-center rounded-xl ${tone.soft}`}>
        <TrashIcon size={18} />
      </span>
      <span className={`${PANEL} flex flex-col gap-1 p-1.5`}>
        <Bar w="w-12" />
        <span className={`w-fit text-[8px] font-bold leading-3 ${tone.label}`}>3 days left</span>
      </span>
    </>
  ),
  // Image Storage: a ring of how much of the space's room is used.
  storage: (tone) => (
    <span className={`${PANEL} flex items-center gap-2 p-1.5 pr-2.5`}>
      <svg viewBox="0 0 24 24" className="size-8 -rotate-90" aria-hidden>
        <circle
          cx="12"
          cy="12"
          r="9"
          fill="none"
          strokeWidth="3.5"
          className="stroke-slate-200 dark:stroke-slate-600"
        />
        <circle
          cx="12"
          cy="12"
          r="9"
          fill="none"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray="38 57"
          className={tone.line}
        />
      </svg>
      <span className="flex flex-col gap-1">
        <span className={`text-[9px] font-bold leading-3 ${tone.label}`}>64%</span>
        <Bar w="w-10" />
      </span>
    </span>
  ),
  // Upgrade to Pro: the sparkle, and what Pro adds.
  pro: (tone) => (
    <>
      <span className={`flex size-8 items-center justify-center rounded-full ${tone.solid}`}>
        <SparkleIcon size={15} />
      </span>
      <span className={`${PANEL} flex flex-col gap-1 p-1.5`}>
        <span className={`w-fit rounded px-1 text-[8px] font-bold leading-3 ${tone.soft}`}>
          Pro
        </span>
        <Bar w="w-12" />
      </span>
    </>
  ),
};
