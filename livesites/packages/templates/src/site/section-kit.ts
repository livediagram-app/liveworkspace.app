// The parts the Section Library's variants are built from (docs/specs/030-site/section-library.md "How a variant is
// built"): small builders for a section's nodes, each named by its **slot** (Heading, Body, Item, ...), so a section's
// words and pictures can be read back out (./section-content.ts) and poured into another variant (Swap Layout, Shuffle
// with Layout unkept, an AI section). Every colour is a theme token and every size a text style or space token.
import { siteNodeId, type NodeProps, type SiteLink, type SiteNode } from '@livesites/design/site';

/** The slot names a variant gives its nodes. The Layers list shows them as the nodes' names. */
export const SLOTS = {
  eyebrow: 'Eyebrow',
  heading: 'Heading',
  body: 'Body',
  note: 'Note',
  image: 'Image',
  button: 'Button',
  items: 'Items',
  item: 'Item',
  itemTitle: 'Item Title',
  itemSubtitle: 'Item Subtitle',
  itemText: 'Item Text',
  itemMeta: 'Item Meta',
  itemImage: 'Item Image',
  itemIcon: 'Item Icon',
  itemPoint: 'Item Point',
  itemButton: 'Item Button',
  brand: 'Brand',
  field: 'Field',
} as const;

type Kids = (SiteNode | null | undefined | false)[];
const kids = (k: Kids) => k.filter((n): n is SiteNode => !!n);

export function node(
  type: SiteNode['type'],
  name: string | undefined,
  props: NodeProps,
  extra: Pick<SiteNode, 'overrides' | 'children'> = {},
): SiteNode {
  return {
    id: siteNodeId(),
    type,
    ...(name ? { name } : {}),
    props,
    ...(extra.overrides ? { overrides: extra.overrides } : {}),
    ...(extra.children ? { children: extra.children } : {}),
  };
}

/** A section's root: a full-width band. */
export function section(
  props: NodeProps,
  children: Kids,
  overrides?: SiteNode['overrides'],
): SiteNode {
  return node(
    'section',
    undefined,
    { spacing: 'normal', ...props },
    { children: kids(children), ...(overrides ? { overrides } : {}) },
  );
}

export function stack(
  props: NodeProps,
  children: Kids,
  name?: string,
  overrides?: SiteNode['overrides'],
): SiteNode {
  return node(
    'stack',
    name,
    { direction: 'column', ...props },
    { children: kids(children), ...(overrides ? { overrides } : {}) },
  );
}

export const row = (
  props: NodeProps,
  children: Kids,
  name?: string,
  overrides?: SiteNode['overrides'],
) => stack({ direction: 'row', ...props }, children, name, overrides);

export const grid = (
  columns: number,
  props: NodeProps,
  children: Kids,
  name?: string,
  overrides?: SiteNode['overrides'],
) => stack({ direction: 'grid', columns, ...props }, children, name, overrides);

/** Words in a text style; nothing when `text` is empty (a slot the content leaves out). */
export function text(
  name: string,
  value: string | undefined,
  style: NonNullable<NodeProps['textStyle']>,
  props: NodeProps = {},
  overrides?: SiteNode['overrides'],
): SiteNode | null {
  if (!value) return null;
  return node(
    'text',
    name,
    { text: value, textStyle: style, ...props },
    overrides ? { overrides } : {},
  );
}

export type ButtonContent = { text: string; link?: SiteLink };
export type ImageContent = {
  src?: string;
  /** `src`, when it is known to be its link's share picture (section-library.md "A link's share picture"). */
  shareSrc?: string;
  alt?: string;
  art?: NodeProps['art'];
  /** A logo's built-in mark (a Logos section's: section-library.md "A logo may be a picture"). */
  mark?: NodeProps['mark'];
} & MediaContent &
  FrameContent;

/** How a picture sits in its frame, its own choice (pictures.ts), which goes wherever it does. */
export type FrameContent = Pick<NodeProps, 'show' | 'shape' | 'focus'>;

export const frameOf = (p: FrameContent): FrameContent => ({
  ...(p.show ? { show: p.show } : {}),
  ...(p.shape ? { shape: p.shape } : {}),
  ...(p.focus ? { focus: p.focus } : {}),
});

/** A picture's video or embed, which goes wherever its picture does (video-and-embeds.md "Layouts"). */
export type MediaContent = Pick<NodeProps, 'media' | 'video' | 'embed' | 'mediaHeight'>;

/** The video or embed a picture holds, its other mode's settings kept with it. */
export const mediaOf = (p: MediaContent): MediaContent => ({
  ...(p.media ? { media: p.media } : {}),
  ...(p.video ? { video: p.video } : {}),
  ...(p.embed ? { embed: p.embed } : {}),
  ...(p.mediaHeight ? { mediaHeight: p.mediaHeight } : {}),
});

export function button(
  b: ButtonContent | undefined,
  variant: NodeProps['variant'] = 'primary',
  props: NodeProps = {},
  name: string = SLOTS.button,
): SiteNode | null {
  if (!b?.text) return null;
  return node('button', name, {
    text: b.text,
    variant,
    ...(b.link ? { link: b.link } : {}),
    ...props,
  });
}

export function link(
  b: ButtonContent | undefined,
  props: NodeProps = {},
  name: string = SLOTS.button,
): SiteNode | null {
  if (!b?.text) return null;
  return node('link', name, { text: b.text, ...(b.link ? { link: b.link } : {}), ...props });
}

export function image(
  img: ImageContent | undefined,
  props: NodeProps = {},
  name: string = SLOTS.image,
  overrides?: SiteNode['overrides'],
): SiteNode | null {
  if (!img) return null;
  return node(
    'image',
    name,
    {
      ...(img.src ? { src: img.src } : {}),
      ...(img.src && img.shareSrc === img.src ? { shareSrc: img.src } : {}),
      ...(img.alt ? { alt: img.alt } : {}),
      ...mediaOf(img),
      ...frameOf(img),
      art: img.art ?? 'blob',
      aspect: '4/3',
      radius: 'theme',
      ...props,
    },
    overrides ? { overrides } : {},
  );
}

export const icon = (id: string | undefined, props: NodeProps = {}): SiteNode | null =>
  id ? node('icon', SLOTS.itemIcon, { icon: id, ...props }) : null;

export const divider = (props: NodeProps = {}): SiteNode => node('divider', undefined, props);

/** A row of buttons that stacks to full width on a phone. */
export function buttons(list: (SiteNode | null)[], props: NodeProps = {}): SiteNode | null {
  const real = kids(list);
  if (!real.length) return null;
  return row({ gap: 'sm', wrap: true, align: 'center', ...props }, real, 'Buttons');
}

/** A heading block: eyebrow, heading and body, centred or not. */
export function intro(
  c: { eyebrow?: string; heading?: string; body?: string },
  opts: {
    align?: 'start' | 'center';
    heading?: NonNullable<NodeProps['textStyle']>;
    measure?: number;
  } = {},
): SiteNode | null {
  const centre = opts.align === 'center';
  const parts = kids([
    text(SLOTS.eyebrow, c.eyebrow, 'eyebrow', { color: { token: 'accent' } }),
    text(SLOTS.heading, c.heading, opts.heading ?? 'h2', {
      measure: opts.measure ?? 22,
      ...(centre ? { textAlign: 'center' } : {}),
    }),
    text(SLOTS.body, c.body, 'lead', {
      color: { token: 'muted' },
      measure: 58,
      ...(centre ? { textAlign: 'center' } : {}),
    }),
  ]);
  if (!parts.length) return null;
  return stack({ gap: 'md', align: centre ? 'center' : 'start' }, parts, 'Intro');
}
