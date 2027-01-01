// A link's share picture (docs/specs/030-site/section-library.md "A link's share picture"): which pictures of a Work
// section are the linked website's own Open Graph picture, and the sensible size each is drawn at, settled on the tree
// before its section's own Pictures choice (pictures.ts framedTree), so every drawing of the page agrees.
import { isLinkableItem } from './item-link';
import type { FramedNode, PicturesLook } from './pictures';
import type { NodeOverrides, NodeProps, SiteLink, SiteNode } from './types';

/** The usual share picture's shape: every one is framed in it, so its space is known before it loads. */
export const SHARE_FRAME = '1200/630';
/** A large project's share of its row at most, beside a column of 2: half the section. */
const LEAD_GROW = 2;

/** The room Whole keeps at a frame's two sides at Desktop, px (pictures.ts pictureRules): a picture in a row's column
 *  of its own (Index Rows) starts from it, so the column is as wide as one with another picture in it. */
const WHOLE_ROOM = 48;

/** Words an address uses to name itself a share picture. */
const NAMES_ITSELF =
  /(?:^|[/._-])(?:open-?graph|og|twitter|social|share)[-_]?(?:image|img|card|picture|preview)(?:$|[/._\-0-9])|^opengraph\./i;

function webAddress(raw: string | undefined): URL | null {
  if (!raw || !/^https?:\/\//i.test(raw.trim())) return null;
  try {
    return new URL(raw.trim());
  } catch {
    return null;
  }
}

const bare = (u: URL) => u.hostname.toLowerCase().replace(/^www\./, '');
const sameSite = (a: string, b: string) => a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`);

/** Whether `p` is the share picture of the website `link` goes to: recorded as one, or its address says so. */
export function isSharePicture(
  p: Pick<NodeProps, 'src' | 'shareSrc' | 'media'>,
  link: SiteLink | undefined,
): boolean {
  if (!p.src || p.media || link?.kind !== 'url') return false;
  const to = webAddress(link.url);
  if (!to) return false;
  if (p.shareSrc === p.src) return true;
  const from = webAddress(p.src);
  if (!from) return false;
  return (
    sameSite(bare(from), bare(to)) ||
    NAMES_ITSELF.test(from.pathname) ||
    NAMES_ITSELF.test(from.hostname)
  );
}

/** Whether a section's Pictures choice is one someone made: Whole alone is what a new section starts with. */
const sectionChose = (look: PicturesLook | undefined) =>
  !!look && (!!look.shape || !!look.size || (!!look.show && look.show !== 'whole'));

const pictureChose = (n: SiteNode) => {
  const p = n.props;
  const bags = [p, n.overrides?.tablet, n.overrides?.phone];
  return (
    !!(p.show || p.shape || p.focus) ||
    p.aspect === 'auto' ||
    bags.some((b) => b && (b.fit === 'contain' || b.imageWidth)) ||
    bags.slice(1).some((b) => b?.src)
  );
};

const dropFrame = (o: NodeOverrides | undefined): NodeOverrides | undefined =>
  o &&
  Object.fromEntries(Object.entries(o).map(([bp, { aspect: _a, fit: _f, ...rest }]) => [bp, rest]));

const pictureIn = (item: SiteNode): SiteNode | undefined => {
  for (const c of item.children ?? []) {
    if (c.props.hidden) continue;
    const hit = c.type === 'image' ? c : pictureIn(c);
    if (hit) return hit;
  }
  return undefined;
};

const isItem = (n: SiteNode) => isLinkableItem('work', n);
/** The share picture an item draws with no choice made for it, or undefined. */
const shareOf = (item: SiteNode) => {
  const pic = pictureIn(item);
  return pic && isSharePicture(pic.props, item.props.link) && !pictureChose(pic) ? pic : undefined;
};

/** Whether items stand side by side in it at some size, where their pictures must be of one height. */
const sideBySide = (n: SiteNode) =>
  [n.props.direction, n.overrides?.tablet?.direction].some((d) => d === 'grid' || d === 'row');

function sharePicture(pic: SiteNode, even: boolean): FramedNode {
  const { fit: _, ...props } = pic.props;
  const overrides = even ? dropFrame(pic.overrides) : pic.overrides;
  return {
    ...pic,
    props: { ...props, show: 'whole', ...(even ? { aspect: SHARE_FRAME } : {}) },
    ...(overrides ? { overrides } : {}),
    share: true,
    // In a panel (Case Studies) it keeps Whole's room round it.
    ...(pic.props.radius === 'none' ? {} : { flush: pic.props.grow ? WHOLE_ROOM : 0 }),
  };
}

/** An item with its share picture framed, and laid out for it: beside its words where the picture had the section's
 *  width (Showcase), and at most half of a row it shares (Case Studies, Feature's large project). */
function shareItem(item: SiteNode, pic: SiteNode, even: boolean, variant: string): SiteNode {
  const swap = (n: SiteNode): SiteNode =>
    n === pic ? sharePicture(n, even) : n.children ? { ...n, children: n.children.map(swap) } : n;
  const out = swap(item);
  const [first, second, ...rest] = out.children!;
  if (
    variant === 'work.showcase' &&
    first!.id === pic.id &&
    second?.type === 'stack' &&
    !rest.length
  )
    return {
      ...out,
      props: { ...out.props, direction: 'row', gap: '2xl', align: 'center' },
      overrides: { ...out.overrides, phone: { gap: 'lg', ...out.overrides?.phone } },
      children: [
        { ...first!, props: { ...first!.props, grow: 1 } },
        { ...second, props: { ...second.props, grow: 1, direction: 'column', gap: 'md' } },
      ],
    };
  if (variant === 'work.cases' && first!.id === pic.id && second)
    return {
      ...out,
      children: [
        { ...first!, props: { ...first!.props, grow: second.props.grow ?? 1 } },
        second,
        ...rest,
      ],
    };
  if (variant === 'work.feature' && (item.props.grow ?? 0) > LEAD_GROW)
    return { ...out, props: { ...out.props, grow: LEAD_GROW } };
  return out;
}

/** A Work section's tree with its links' share pictures settled; the very same tree when it has none. */
export function withSharePictures(root: SiteNode, variant: string | undefined): SiteNode {
  if (!variant?.startsWith('work.') || sectionChose(root.props.pictures)) return root;
  const walk = (n: SiteNode): SiteNode => {
    if (!n.children) return n;
    const items = n.children.filter((c) => isItem(c) && !c.props.hidden);
    const shares = new Map(items.map((i) => [i, shareOf(i)]));
    // A picture of another kind beside them keeps its layout's frame, so they all do.
    const even = !sideBySide(n) || items.every((i) => shares.get(i) || !pictureIn(i));
    const halves = n.overrides?.tablet?.direction === 'row' && items.some((i) => shares.get(i));
    const children = n.children.map((c) => {
      const pic = shares.get(c);
      const out = pic ? shareItem(c, pic, even, variant) : walk(c);
      // Two up at Tablet (Feature's side projects), each an equal half whatever its picture's own width.
      return halves && shares.has(c) && out.props.grow === undefined
        ? { ...out, props: { ...out.props, grow: 1 } }
        : out;
    });
    return children.some((c, i) => c !== n.children![i]) ? { ...n, children } : n;
  };
  return walk(root);
}
