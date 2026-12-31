// A section drawn over a background picture or video, through Swap Layout (docs/specs/030-site/section-library.md
// "Over a picture"): a layout over a picture builds its background from the section's picture, so the picture moves
// between the background and an Image as the layout changes, and the person's own choices (a video, the overlay,
// Fit, Position) go with the section. A background the person set on a layout that has none stays as it is.
import { hasBackdrop, isFill, type NodeProps, type SiteNode } from '@livesites/design/site';
import { frameOf, type ImageContent } from './section-kit';
import type { SectionContent } from './section-content';
import type { SectionVariant } from './section-variant';

/** Every background prop a section may carry. */
const BG_KEYS = [
  'bgMedia',
  'bgSrc',
  'bgArt',
  'bgVideo',
  'bgFit',
  'bgFocus',
  'bgOverlay',
  'bgOverlayOpacity',
] as const satisfies readonly (keyof NodeProps)[];
/** The person's choices that go with the section to whatever layout it takes: not the picture, which is content. */
const LOOK_KEYS = [
  'bgVideo',
  'bgFit',
  'bgFocus',
  'bgOverlay',
  'bgOverlayOpacity',
] as const satisfies readonly (keyof NodeProps)[];

/** A layout's background props: a picture (the section's, else `art`) under a Text overlay the words follow. */
export function backdropProps(
  img: ImageContent | undefined,
  art: NonNullable<NodeProps['art']>,
  props: NodeProps = {},
): NodeProps {
  return {
    bgMedia: 'picture',
    ...(img?.src ? { bgSrc: img.src } : {}),
    bgArt: img?.art ?? art,
    // A background is decorative and draws no description; its picture keeps the one it had, for an Image later.
    ...(img?.alt ? { alt: img.alt } : {}),
    bgOverlay: { token: 'text' },
    bgOverlayOpacity: 65,
    ...props,
  };
}

/** The section's content, its background picture as its picture when its layout draws one: the background wins,
 *  with the description it keeps (`alt`), else that of the Image it came from while that is the same picture. */
export function contentWithBackdrop(
  root: SiteNode,
  variant: Pick<SectionVariant, 'backdrop'> | undefined,
  content: SectionContent,
): SectionContent {
  const p = variant?.backdrop ? backdropHost(root)?.props : undefined;
  if (!p || (!p.bgSrc && !p.bgArt)) return content;
  const kept = content.image;
  const same =
    !!kept && (kept.src ?? '') === (p.bgSrc ?? '') && (!!p.bgSrc || kept.art === p.bgArt);
  const alt = p.alt ?? (same ? kept?.alt : undefined);
  const image: ImageContent = {
    ...(p.bgSrc ? { src: p.bgSrc } : { art: p.bgArt! }),
    ...(alt ? { alt } : {}),
    // Its own place in a frame waits, unused behind the words, for the next layout with one.
    ...(same ? frameOf(kept) : {}),
  };
  return { ...content, image };
}

/** What a freshly built layout shows of `content`: with its background as the picture, the same picture it came
 *  from (so Swap Layout keeps nothing hidden for it). */
export function shownWithBackdrop(
  built: SiteNode,
  variant: Pick<SectionVariant, 'backdrop'> | undefined,
  content: SectionContent,
  shown: SectionContent,
): SectionContent {
  if (!variant?.backdrop || shown.image) return shown;
  return contentWithBackdrop(built, variant, {
    ...shown,
    ...(content.image ? { image: content.image } : {}),
  });
}

/** The box a layout draws its background on: the section, else its first group with one (Photo Panel's). */
export function backdropHost(root: SiteNode): SiteNode | null {
  if (hasBackdrop(root.props)) return root;
  for (const c of root.children ?? []) {
    if (c.type !== 'stack' || c.props.hidden) continue;
    const found = backdropHost(c);
    if (found) return found;
  }
  return null;
}

const pick = (p: NodeProps | undefined, keys: readonly (keyof NodeProps)[]): NodeProps => {
  const out: Record<string, unknown> = {};
  for (const k of keys) if (p?.[k] !== undefined) out[k] = p[k];
  return out;
};
const without = (p: NodeProps | undefined, keys: readonly (keyof NodeProps)[]): NodeProps => {
  const out: Record<string, unknown> = { ...p };
  for (const k of keys) delete out[k];
  return out;
};

/** The new layout's root with the old section's background carried over: the person's own background whole, else
 *  their choices over the new layout's (kept unshown when it draws none). */
export function carryBackdrop(
  old: SiteNode,
  oldVariant: Pick<SectionVariant, 'backdrop'> | undefined,
  built: SiteNode,
): SiteNode {
  const own = hasBackdrop(old.props) && !oldVariant?.backdrop;
  const keys = own ? BG_KEYS : LOOK_KEYS;
  const merge = (next: NodeProps | undefined, from: NodeProps | undefined): NodeProps => {
    // A gradient, pattern or design is the person's (no layout draws one): it goes with the section too.
    const carried = {
      ...pick(from, keys),
      ...(isFill(from?.background) ? { background: from.background } : {}),
    };
    return own ? { ...without(next, BG_KEYS), ...carried } : { ...next, ...carried };
  };
  const props = merge(built.props, old.props);
  const overrides: NonNullable<SiteNode['overrides']> = {};
  for (const bp of ['tablet', 'phone'] as const) {
    const o = merge(built.overrides?.[bp], old.overrides?.[bp]);
    if (Object.keys(o).length) overrides[bp] = o;
  }
  const { overrides: _, ...rest } = built;
  return { ...rest, props, ...(Object.keys(overrides).length ? { overrides } : {}) };
}
