// How a section's pictures sit in their frames (docs/specs/030-site/section-library.md "Pictures, whole or filling").
import { describe, expect, it } from 'vitest';
import {
  framedPictures,
  framedTree,
  parseProps,
  PICTURE_MARK,
  pictureClass,
  pictureRules,
  pictureSizeOf,
  sectionCss,
  type NodeProps,
  type PicturesLook,
  type SiteNode,
} from './index';

const SRC = 'https://pictures.example/ferry.png';
const image = (id: string, props: NodeProps = {}, overrides?: SiteNode['overrides']): SiteNode => ({
  id,
  type: 'image',
  props: { src: SRC, aspect: '4/3', ...props },
  ...(overrides ? { overrides } : {}),
});
const section = (pictures: PicturesLook | undefined, ...children: SiteNode[]): SiteNode => ({
  id: 'root',
  type: 'section',
  props: pictures ? { pictures } : {},
  children: [{ id: 'items', type: 'stack', props: { direction: 'row' }, children }],
});
const drawn = (root: SiteNode, variant = 'work.grid') =>
  framedTree(root, variant).children![0]!.children!;
const only = (look: PicturesLook | undefined, n: SiteNode, variant?: string) =>
  drawn(section(look, n), variant)[0]! as SiteNode & { most?: number };

describe('framedTree', () => {
  it('leaves a section with no choice the very tree it was', () => {
    const root = section(undefined, image('a'), { id: 't', type: 'text', props: { text: 'Hi' } });
    expect(framedTree(root, 'work.showcase')).toBe(root);
  });

  it('settles the section’s choice on each picture, and a picture’s own over it', () => {
    const [a, b] = drawn(
      section(
        { show: 'whole', shape: '16/9' },
        image('a'),
        image('b', { show: 'fill', shape: '1/1' }),
      ),
    );
    expect(a!.props).toMatchObject({ show: 'whole', aspect: '16/9' });
    expect(b!.props).toMatchObject({ show: 'fill', aspect: '1/1' });
  });

  it('takes away what a width overrode of the choice, and nothing else', () => {
    const n = image(
      'a',
      { fit: 'contain' },
      { phone: { aspect: '1/1', fit: 'cover', hidden: true } },
    );
    const both = only({ show: 'fill', shape: '4/5' }, n);
    expect(both.props.fit).toBeUndefined();
    expect(both.overrides).toEqual({ phone: { hidden: true } });
    expect(only({ shape: '4/5' }, n).overrides).toEqual({ phone: { fit: 'cover', hidden: true } });
    expect(only({ show: 'whole' }, n).overrides).toEqual({
      phone: { aspect: '1/1', hidden: true },
    });
    const none = only({ show: 'whole' }, { id: 'a', type: 'image', props: { src: SRC } });
    expect(none.props).toEqual({ src: SRC, show: 'whole' });
  });

  it('gives a video and built-in art a shape, never Whole or Fill', () => {
    const film = only({ show: 'whole', shape: '16/9' }, image('v', { media: 'video' }));
    expect(film.props).toMatchObject({ aspect: '16/9' });
    expect(film.props.show).toBeUndefined();
    const art = image('b', { src: undefined, art: 'peaks' });
    expect(only({ show: 'whole' }, art)).toBe(art);
  });

  it('leaves a logo and a small portrait alone', () => {
    const logo = image('l', { logo: true });
    const face = image('f', { imageWidth: 48, radius: 'pill' });
    expect(drawn(section({ show: 'whole' }, logo, face))).toEqual([logo, face]);
  });

  it('holds Showcase’s pictures to the size, 720 to start, and to the full width before a choice', () => {
    expect(pictureSizeOf(undefined, 'work.showcase')).toBeUndefined();
    expect(pictureSizeOf({ size: 480 }, 'work.grid')).toBeUndefined();
    expect(pictureSizeOf({}, 'work.showcase')).toBe('full');
    expect(pictureSizeOf({ show: 'own' }, 'work.showcase')).toBe(720);
    const show = (look: PicturesLook, props?: NodeProps) =>
      only(look, image('a', props), 'work.showcase');
    expect(show({ show: 'whole' })).toMatchObject({ most: 720, props: { aspect: '21/9' } });
    expect(show({ show: 'whole' }).props.imageWidth).toBeUndefined();
    expect(show({ show: 'whole', size: 'full' })).toMatchObject({ props: { aspect: '16/9' } });
    expect(show({ show: 'whole', shape: '1/1' }).props.aspect).toBe('1/1');
    expect(show({ show: 'fill', size: 960 }).props.imageWidth).toBe(960);
    expect(show({ show: 'fill' }, { imageWidth: 320 }).props.imageWidth).toBe(320);
  });
});

describe('what a picture is drawn with', () => {
  const css = (look: PicturesLook, props?: NodeProps, variant = 'work.grid') =>
    sectionCss(section(look, image('a', props)), variant);

  it('a frame of its own shape, a ground, or the part kept', () => {
    expect(css({ show: 'own' })).toMatch(/aspect-ratio:auto/);
    expect(css({ show: 'own' })).toMatch(/align-self:center/);
    expect(css({ show: 'whole' }, {}, 'work.showcase')).toContain('--ls-pm:720px');
    expect(css({ show: 'whole' })).not.toContain('--ls-pm');
    expect(css({ show: 'whole' }, { radius: 'none' })).toContain('background:none');
    expect(css({ show: 'fill' }, { focus: 'top-left' })).toContain('--ls-pk:');
    expect(css({ show: 'fill' }, { focus: 'center' })).not.toContain('--ls-pk');
    expect(css({ show: 'whole' }, { focus: 'left' })).not.toContain('--ls-pk');
  });

  it('own shape in a column does not centre itself', () => {
    const root = section({ show: 'own' }, image('a'));
    root.children![0]!.props.direction = 'column';
    expect(sectionCss(root, 'work.list')).not.toContain('align-self:center');
  });

  it('marks the pictures the rules are for, and no other', () => {
    expect(pictureClass({ show: 'whole' })).toBe(' ls-whole');
    expect(pictureClass({ src: SRC, focus: 'left' })).toBe(' ls-keep');
    expect(pictureClass({ src: SRC, focus: 'center' })).toBe('');
    expect(pictureClass({ focus: 'left' })).toBe('');
    expect(pictureClass({ src: SRC })).toBe('');
    expect(PICTURE_MARK.test('<figure class="ls-img ls-whole x">')).toBe(true);
    expect(PICTURE_MARK.test('<figure class="ls-img x">')).toBe(false);
    expect(pictureRules('.ls-site')).toHaveLength(3);
  });
});

describe('framedPictures', () => {
  it('is the pictures the choice reaches, in the four kinds that have it', () => {
    const root = section(
      undefined,
      image('a'),
      image('l', { logo: true }),
      image('h', { hidden: true }),
    );
    root.children!.push({
      id: 'gone',
      type: 'stack',
      props: { hidden: true },
      children: [image('g')],
    });
    expect(framedPictures({ kind: 'work' }, root).map((n) => n.id)).toEqual(['a']);
    expect(framedPictures({ kind: 'team' }, root)).toEqual([]);
  });
});

describe('parseProps', () => {
  it('keeps what is valid of each choice and leaves the rest out', () => {
    expect(
      parseProps({
        pictures: { show: 'whole', shape: '16/9', size: 960, more: 1 },
        show: 'own',
        shape: '1/1',
        focus: 'top',
      }),
    ).toEqual({
      pictures: { show: 'whole', shape: '16/9', size: 960 },
      show: 'own',
      shape: '1/1',
      focus: 'top',
    });
    expect(
      parseProps({
        pictures: { show: 'stretch', shape: 'round', size: 500 },
        show: 'zoom',
        shape: 'auto',
        focus: 'middle',
      }),
    ).toEqual({});
    expect(parseProps({ pictures: 'whole' })).toEqual({});
  });
});
