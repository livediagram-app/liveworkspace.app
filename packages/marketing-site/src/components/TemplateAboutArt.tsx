import { lucideArrowRight, lucideLink, lucideUser } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { templatePreviewPath, type TemplatePicture } from '../lib/template-pages';

// The small pictures of a template page's About section (TemplateAbout): the template peeking into What it is for,
// the people of Who uses it, and one scene per How it works step (press Use this template, change anything, share the
// link). Drawn in the app's own brand tokens from markup and a few glyphs, with no image but the template's own, so
// they cost the page next to nothing. All decorative: the words beside them say it, so the scenes' own words (the
// button's, the chip's) are drawn from a data attribute by CSS, out of the page's text for readers and search.

const ArrowIcon = lucideGlyph(lucideArrowRight, 12);
const PersonIcon = lucideGlyph(lucideUser, 14);
const LinkIcon = lucideGlyph(lucideLink, 12);

/** The template's picture on its plate: the static preview.svg the hub's tiles load (no second inline copy of the
 *  drawing in the page), lazily, in a fixed 8:5 frame so it never shifts the layout. Re-lit in dark by the plate. A
 *  `picture` (a photograph of the template) fills the frame from its top instead, as it is in either appearance. */
export function TemplatePreviewPlate({
  kind,
  picture,
  className = '',
}: {
  kind: string;
  picture?: TemplatePicture;
  className?: string;
}) {
  // A photograph fills its frame: the drawn art's padding is no part of it.
  if (picture) return <TemplatePhoto picture={picture} />;
  return (
    <span
      className={`preview-art-tile flex aspect-[8/5] items-center justify-center overflow-hidden rounded-xl bg-slate-50 p-3 sm:p-4 ${className}`}
    >
      <img
        src={templatePreviewPath(kind)}
        alt=""
        width={320}
        height={200}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-contain"
      />
    </span>
  );
}

/** A photograph of a template in a fixed 8:5 frame, from its top, loaded lazily. Decorative: the name beside it says
 *  what it is. */
export function TemplatePhoto({
  picture,
  sizes = '(min-width: 1024px) 24rem, 50vw',
  className = '',
}: {
  picture: TemplatePicture;
  sizes?: string;
  className?: string;
}) {
  return (
    <span
      className={`block aspect-[8/5] overflow-hidden rounded-xl bg-white ring-1 ring-slate-900/10 dark:ring-white/10 ${className}`}
    >
      <img
        src={picture.src}
        srcSet={picture.srcSet}
        sizes={picture.srcSet ? sizes : undefined}
        alt=""
        width={picture.width}
        height={picture.height}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover object-top"
      />
    </span>
  );
}

const AVATAR =
  '-ml-2 flex size-[1.875rem] shrink-0 items-center justify-center rounded-full border-2 border-white dark:border-slate-900';

// Four people, the first in the brand: a team, not one person.
const AVATAR_FILLS = [
  'bg-brand-700 text-white',
  'bg-white text-brand-700 dark:bg-slate-800 dark:text-brand-300',
  'bg-brand-100 text-brand-700 dark:bg-brand-500/30 dark:text-brand-200',
  'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200',
] as const;

export function Avatars({ count = 4 }: { count?: 3 | 4 }) {
  return (
    <span aria-hidden className="flex pl-2">
      {AVATAR_FILLS.slice(0, count).map((fill) => (
        <span key={fill} className={`${AVATAR} ${fill}`}>
          <PersonIcon />
        </span>
      ))}
    </span>
  );
}

// The pointer, as the editor draws it: an arrow head with a short tail.
function Cursor() {
  return (
    <svg
      aria-hidden
      width="20"
      height="20"
      viewBox="0 0 24 24"
      className="absolute -right-3 -bottom-3.5 fill-white stroke-slate-900 dark:fill-slate-900 dark:stroke-slate-100"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z" />
    </svg>
  );
}

/** Step 1: the button, pressed. */
function PressScene() {
  return (
    <span className="relative inline-flex items-center gap-1.5 rounded-md bg-brand-700 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-sm">
      <span
        data-label="Use this template"
        className="text-optical-centre before:content-[attr(data-label)]"
      />
      <ArrowIcon />
      <Cursor />
    </span>
  );
}

const HANDLE =
  'absolute size-[0.4375rem] rounded-[2px] border-[1.5px] border-brand-500 bg-white dark:bg-slate-900';

/** Step 2: a selected shape with its handles, its words being typed over. */
function ChangeScene() {
  return (
    <span className="relative flex h-11 w-24 items-center gap-1.5 rounded border-[1.5px] border-dashed border-brand-500 px-2.5">
      <span className="h-1.5 w-12 rounded-full bg-brand-500/80" />
      <span className="h-[1.125rem] w-0.5 bg-slate-900 dark:bg-slate-100" />
      <span className={`${HANDLE} -top-1 -left-1`} />
      <span className={`${HANDLE} -top-1 -right-1`} />
      <span className={`${HANDLE} -bottom-1 -left-1`} />
      <span className={`${HANDLE} -right-1 -bottom-1`} />
    </span>
  );
}

/** Step 3: the people it is shared with, and the link that brings them. */
function ShareScene() {
  return (
    <span className="flex items-center gap-2.5">
      <Avatars count={3} />
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-brand-700 dark:border-slate-700 dark:bg-slate-900 dark:text-brand-300">
        <LinkIcon />
        <span
          data-label="Copy link"
          className="text-optical-centre before:content-[attr(data-label)]"
        />
      </span>
    </span>
  );
}

export const STEP_SCENES = [PressScene, ChangeScene, ShareScene] as const;
