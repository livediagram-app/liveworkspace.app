// How a section's pictures sit in their frames (docs/specs/030-site/section-library.md "Pictures, whole or filling"): the
// section's Pictures choice and any picture's own, settled onto each picture before the section is drawn, so the HTML
// and the CSS read the same thing. A section with no choice, whose pictures have none, is the very tree it was.
import { withSharePictures } from './share-pictures';
import type { NodeProps, SectionKind, SiteNode, SiteSection } from './types';

export { isSharePicture } from './share-pictures';

/** `whole` is all of the picture inside its frame on a soft ground; `own` a frame of the picture's own shape; `fill`
 *  the frame filled, the picture cut to it. */
export const PICTURE_SHOWS = ['whole', 'own', 'fill'] as const;
export type PictureShow = (typeof PICTURE_SHOWS)[number];

/** The shapes a section's or a picture's frame may be given; absent is the layout's own. */
export const PICTURE_SHAPES_OFFERED = ['1/1', '4/3', '4/5', '16/9', '21/9'] as const;

/** Showcase's sizes: the widest a picture is drawn, px, or the section's width. */
export const PICTURE_SIZES = [480, 720, 960, 'full'] as const;
export type WorkPictureSize = (typeof PICTURE_SIZES)[number];
export const DEFAULT_PICTURE_SIZE: WorkPictureSize = 720;

export type PicturesLook = { show?: PictureShow; shape?: string; size?: WorkPictureSize };

/** The kinds whose panel offers Pictures. Only Work's new sections start Whole: most of the others hold photos. */
export const PICTURE_KINDS: ReadonlySet<SectionKind> = new Set([
  'work',
  'gallery',
  'features',
  'hero',
]);
/** The layout whose pictures have a Size: each runs the section's width. */
export const SIZED_LAYOUT = 'work.showcase';

/** Showcase's frame for a Whole picture at Desktop, by its size: as tall as the picture wants, and room round it. */
const WHOLE_FRAME: Readonly<Record<WorkPictureSize, string>> = {
  480: '32/9',
  720: '21/9',
  960: '2/1',
  full: '16/9',
};

export const isWorkPictureSize = (v: unknown): v is WorkPictureSize =>
  (PICTURE_SIZES as readonly unknown[]).includes(v);

/** The size a section's pictures are drawn at in its layout: none but in Showcase, and the full width in one that
 *  has made no choice (a section saved before there was one). */
export function pictureSizeOf(
  look: PicturesLook | undefined,
  variant: string | undefined,
): WorkPictureSize | undefined {
  if (variant !== SIZED_LAYOUT || !look) return undefined;
  return look.size ?? (look.show ? DEFAULT_PICTURE_SIZE : 'full');
}

/** A picture as it is drawn: `most` is the widest it is (a Whole one inside its frame), px, where its section sets a
 *  size; `share`, that it is a link's share picture at its own sensible size (share-pictures.ts), `flush` with its frame's
 *  edges (the px its column in a row starts from). */
export type FramedNode = SiteNode & { most?: number; share?: true; flush?: number };

const dropped = (p: NodeProps, keys: readonly (keyof NodeProps)[]): NodeProps => {
  const out = { ...p };
  for (const k of keys) delete out[k];
  return out;
};

function framed(n: SiteNode, look: PicturesLook | undefined, size: WorkPictureSize | undefined) {
  const p = n.props;
  const film = !!p.media;
  // Built-in art is drawn to fill, and a film fits its own frame: only a person's picture is shown whole or cut.
  const show = film || !p.src ? undefined : (p.show ?? look?.show);
  const shape = p.shape ?? look?.shape;
  if (!show && !shape && !size) return n;
  // The choice is the picture's at every size, so what a width overrode of it goes.
  const gone: (keyof NodeProps)[] = [
    ...(show ? (['fit'] as const) : []),
    ...(shape ? (['aspect'] as const) : []),
  ];
  const props: NodeProps = {
    ...dropped(p, gone),
    ...(shape ? { aspect: shape } : p.aspect ? { aspect: p.aspect } : {}),
    ...(show ? { show } : {}),
  };
  const out: FramedNode = { ...n, props };
  if (n.overrides)
    out.overrides = Object.fromEntries(
      Object.entries(n.overrides).map(([bp, o]) => [bp, dropped(o, gone)]),
    );
  if (size && size !== 'full') {
    out.most = size;
    if (show !== 'whole' && !p.imageWidth) props.imageWidth = size;
  }
  if (size && show === 'whole' && !shape) props.aspect = WHOLE_FRAME[size];
  return out;
}

/** Whether a node is a picture its section's choice reaches: not a logo, nor a small portrait of a set width. */
const isPicture = (n: SiteNode) =>
  n.type === 'image' && !n.props.logo && !(n.props.imageWidth && n.props.radius === 'pill');

/** The pictures a section's choice reaches: none in a kind that offers no choice. */
export function framedPictures(section: Pick<SiteSection, 'kind'>, root: SiteNode): SiteNode[] {
  if (!PICTURE_KINDS.has(section.kind)) return [];
  const walk = (n: SiteNode): SiteNode[] =>
    isPicture(n) ? [n] : n.props.hidden ? [] : (n.children ?? []).flatMap(walk);
  return walk(root).filter((n) => !n.props.hidden);
}

/** The section's tree with each picture's Show, Shape and Size settled on it: its own choice, else the section's. */
export function framedTree(root: SiteNode, variant?: string): SiteNode {
  const look = root.props.pictures;
  const size = pictureSizeOf(look, variant);
  const walk = (n: SiteNode): SiteNode => {
    if (isPicture(n)) return (n as FramedNode).share ? n : framed(n, look, size);
    if (!n.children) return n;
    const children = n.children.map(walk);
    return children.some((c, i) => c !== n.children![i]) ? { ...n, children } : n;
  };
  return walk(withSharePictures(root, variant));
}

/** The classes a page's picture rules hang on: a Whole picture's frame, and one that keeps a part in view. */
const WHOLE_CLASS = 'ls-whole';
const KEEP_CLASS = 'ls-keep';
/** Whether a page's HTML draws a picture that needs the rules. */
export const PICTURE_MARK = /class="ls-img ls-(?:whole|keep) /;

/** A framed picture's class, after its own. */
export function pictureClass(p: NodeProps): string {
  if (p.show === 'whole') return ` ${WHOLE_CLASS}`;
  return p.focus && p.focus !== 'center' && p.src ? ` ${KEEP_CLASS}` : '';
}

/** The rules a Whole picture and a kept point draw with, only on a page that has one: the picture at its own shape,
 *  never enlarged, centred in the frame's room, on a soft tint of the words' colour round it, so the ground suits a dark
 *  theme, a band and a card alike. */
export const pictureRules = (R: string): string[] => [
  `${R} .${WHOLE_CLASS}{display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;padding:min(4%,24px);background:color-mix(in srgb,currentColor 8%,transparent)}`,
  `${R} .${WHOLE_CLASS}>img{width:auto;height:auto;max-width:min(100%,var(--ls-pm,100%));max-height:100%;border-radius:min(var(--ls-r-sm),6px);box-shadow:0 2px 12px rgb(0 0 0/.16)}`,
  `${R} .${KEEP_CLASS}>img{object-position:var(--ls-pk)}`,
];
