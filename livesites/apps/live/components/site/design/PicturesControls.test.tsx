// @vitest-environment jsdom
// A section's Pictures and one picture's own Frame (docs/specs/004-interface-design/site-editor.md "Right panel", Pictures).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  NodeProps,
  PicturesLook,
  SectionKind,
  SiteNode,
  SiteSection,
} from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import type { PropEditor } from '../SiteDesignPanel';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const { PicturesControls, keptPart, shapeRatio } = await import('./PicturesControls');
const { NodeControls } = await import('./NodeControls');

const set = vi.fn();
const SRC = 'https://pictures.example/ferry.png';
const editorFor = (node: SiteNode): PropEditor => ({
  node,
  props: node.props,
  bp: 'desktop',
  overridden: new Set(),
  set,
  reset: vi.fn(),
  site: blankSite('Studio'),
  live: { set: vi.fn(), end: vi.fn(), cancel: vi.fn() },
});
const image = (id: string, props: NodeProps = {}): SiteNode => ({
  id,
  type: 'image',
  props: { src: SRC, ...props },
});

function section(
  pictures: PicturesLook | undefined,
  images: SiteNode[],
  { kind = 'work', variant = 'work.grid' }: { kind?: SectionKind; variant?: string } = {},
) {
  const root: SiteNode = {
    id: 'root',
    type: 'section',
    props: pictures ? { pictures } : {},
    children: images,
  };
  const sec = { id: 's', kind, variant, pageId: 'p', root } as unknown as SiteSection;
  return render(<PicturesControls section={sec} editor={editorFor(root)} />);
}
const press = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  document.body.innerHTML = '';
});

describe('the section’s Pictures', () => {
  it('sets Show and Shape for every picture, Auto taking the shape away', () => {
    section({ show: 'whole', shape: '1/1' }, [image('a'), image('b', { show: 'fill' })]);
    expect(screen.getByRole('radio', { name: 'Whole' }).ariaChecked).toBe('true');
    expect(screen.getByText(/1 picture has its own choice\./)).toBeTruthy();
    press('Fill');
    expect(set).toHaveBeenLastCalledWith({ pictures: { show: 'fill', shape: '1/1' } });
    press('Auto');
    expect(set).toHaveBeenLastCalledWith({ pictures: { show: 'whole' } });
    press('Wide');
    expect(set).toHaveBeenLastCalledWith({ pictures: { show: 'whole', shape: '16/9' } });
    expect(screen.queryByRole('slider')).toBeNull();
  });

  it('clears the choice when its last part goes', () => {
    section(
      { shape: '1/1' },
      [image('a'), image('b', { show: 'fill' }), image('c', { shape: '4/3' })],
      {
        kind: 'gallery',
        variant: 'gallery.grid',
      },
    );
    expect(screen.getByText(/2 pictures have their own choice\./)).toBeTruthy();
    press('Auto');
    expect(set).toHaveBeenLastCalledWith({ pictures: undefined });
  });

  it('sizes Showcase, 720 to start', () => {
    section({ show: 'whole' }, [image('a')], { variant: 'work.showcase' });
    const size = screen.getByRole('slider', { name: 'Size' });
    expect(size.getAttribute('aria-valuetext')).toBe('Medium, 720 px');
    fireEvent.change(size, { target: { value: '0' } });
    expect(set).toHaveBeenLastCalledWith({ pictures: { show: 'whole', size: 480 } });
    fireEvent.change(size, { target: { value: '3' } });
    expect(set).toHaveBeenLastCalledWith({ pictures: { show: 'whole', size: 'full' } });
  });

  it('says an older Work section may be cut, and one press puts it right', () => {
    section(undefined, [image('a')], { variant: 'work.showcase' });
    expect(screen.getByRole('radio', { name: 'Fill' }).ariaChecked).toBe('true');
    expect(screen.getByRole('slider', { name: 'Size' }).getAttribute('aria-valuetext')).toMatch(
      /^Full/,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show Whole' }));
    expect(set).toHaveBeenCalledWith({ pictures: { show: 'whole' } });
  });

  it('says nothing of the kind in a Gallery, or where the pictures are built in', () => {
    section(undefined, [image('a')], { kind: 'gallery', variant: 'gallery.grid' });
    expect(screen.queryByRole('button', { name: 'Show Whole' })).toBeNull();
    cleanup();
    section(undefined, [image('a', { src: undefined, art: 'peaks' })]);
    expect(screen.queryByRole('button', { name: 'Show Whole' })).toBeNull();
    expect(screen.getByText(/Built-in pictures always fill/)).toBeTruthy();
  });

  it('gives a video Shape and Size alone, and is not there without a picture', () => {
    section({ show: 'own' }, [image('v', { media: 'video' })], { variant: 'work.showcase' });
    expect(screen.queryByRole('radiogroup', { name: 'Show' })).toBeNull();
    expect(screen.getByRole('radiogroup', { name: 'Shape' })).toBeTruthy();
    expect(screen.getByRole('slider', { name: 'Size' })).toBeTruthy();
    cleanup();
    expect(section(undefined, []).container.textContent).toBe('');
  });

  it('has no Shape for frames of the pictures’ own', () => {
    const { container } = section({ show: 'own' }, [image('a')]);
    expect(screen.queryByRole('radiogroup', { name: 'Shape' })).toBeNull();
    expect(container.textContent).not.toMatch(/Auto is/);
    cleanup();
    section({ show: 'own' }, [image('a'), image('v', { media: 'video' })]);
    expect(screen.getByRole('radiogroup', { name: 'Shape' })).toBeTruthy();
  });
});

describe('a link’s share picture', () => {
  const item = (src: string): SiteNode => ({
    id: `i-${src}`,
    type: 'stack',
    name: 'Item',
    props: { link: { kind: 'url', url: 'https://pictures.example/' } },
    children: [image(`p-${src}`, { src })],
  });

  it('reads as Whole with no choice made, says its size is its own, and is never said to be cut', () => {
    section(undefined, [item(SRC)]);
    expect(screen.getByRole('radio', { name: 'Whole' }).ariaChecked).toBe('true');
    expect(document.querySelector('[data-pictures-cut]')).toBeNull();
    expect(screen.getByText(/share picture keeps its own size/)).toBeTruthy();
  });

  it('leaves the notice for an uploaded picture beside it', () => {
    section(undefined, [item(SRC), item('/api/images/a?d=s')]);
    expect(document.querySelector('[data-pictures-cut]')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Fill' }).ariaChecked).toBe('true');
  });
});

describe('one picture’s Frame', () => {
  const frame = (props: NodeProps, look?: PicturesLook, aspect = '4/3') => {
    const node = image('a', props);
    return render(
      <NodeControls
        editor={editorFor(node)}
        within={{ look, drawn: { ...node, props: { ...node.props, aspect } } }}
      />,
    );
  };
  const load = async (container: HTMLElement, w: number, h: number) => {
    await screen.findByRole('radiogroup', { name: 'Keep in View' });
    const img = container.querySelector<HTMLImageElement>('[data-field="Keep in View"] img')!;
    Object.defineProperty(img, 'naturalWidth', { value: w });
    Object.defineProperty(img, 'naturalHeight', { value: h });
    fireEvent.load(img);
  };
  const kept = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-kept-part]');

  it('follows the section until it has a choice of its own, which one press clears', () => {
    frame({}, { show: 'whole' });
    expect(screen.getByRole('radio', { name: 'Whole' }).ariaChecked).toBe('true');
    expect(screen.queryByRole('radiogroup', { name: 'Fit' })).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: 'Keep in View' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Use the Section’s Choice' })).toBeNull();
    press('Fill');
    expect(set).toHaveBeenLastCalledWith({ show: 'fill' });
    press('Square');
    expect(set).toHaveBeenLastCalledWith({ shape: '1/1' });
    cleanup();
    frame({ show: 'fill' }, { show: 'whole' });
    fireEvent.click(screen.getByRole('button', { name: 'Use the Section’s Choice' }));
    expect(set).toHaveBeenLastCalledWith({ show: undefined, shape: undefined, focus: undefined });
  });

  it('keeps the part pressed, and fades what the frame cuts', async () => {
    const { container } = frame({ focus: 'left' });
    expect(kept(container)).toBeNull();
    await load(container, 1600, 900);
    expect(kept(container)!.style.left).toBe('0%');
    expect(kept(container)!.style.width).toBe('75%');
    press('Bottom Right');
    expect(set).toHaveBeenLastCalledWith({ focus: 'bottom-right' });
    press('Centre');
    expect(set).toHaveBeenLastCalledWith({ focus: undefined });
  });

  it('moves the point with the arrow keys, and stops at the edge', async () => {
    frame({ focus: 'top-left' });
    const group = await screen.findByRole('radiogroup', { name: 'Keep in View' });
    fireEvent.keyDown(group, { key: 'ArrowLeft' });
    fireEvent.keyDown(group, { key: 'a' });
    expect(set).not.toHaveBeenCalled();
    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(set).toHaveBeenLastCalledWith({ focus: 'top' });
    fireEvent.keyDown(group, { key: 'ArrowDown' });
    expect(set).toHaveBeenLastCalledWith({ focus: 'left' });
  });

  it('says so where nothing is cut, and measures the frame the canvas draws', async () => {
    const { container } = frame({}, undefined, '16/9');
    await load(container, 1600, 900);
    expect(screen.getByText(/^All of it fits/)).toBeTruthy();
    cleanup();
    const host = document.createElement('div');
    host.dataset.siteFrame = 'desktop';
    host.attachShadow({ mode: 'open' }).innerHTML = '<figure data-node="a"></figure>';
    host.shadowRoot!.querySelector('figure')!.getBoundingClientRect = () =>
      ({ width: 450, height: 900 }) as DOMRect;
    document.body.append(host);
    const tall = frame({}, undefined, '16/9').container;
    await load(tall, 900, 900);
    expect(kept(tall)!.style.width).toBe('50%');
  });

  it('gives a video and built-in art a Shape alone, and one kept to Fit reads as Whole', () => {
    frame({ media: 'video', video: { kind: 'file', src: 'x' } as never });
    expect(screen.queryByRole('radiogroup', { name: 'Show' })).toBeNull();
    expect(screen.getByRole('radiogroup', { name: 'Shape' })).toBeTruthy();
    cleanup();
    frame({ src: undefined, art: 'peaks' });
    expect(screen.queryByRole('radiogroup', { name: 'Show' })).toBeNull();
    cleanup();
    frame({ fit: 'contain' });
    expect(screen.getByRole('radio', { name: 'Whole' }).ariaChecked).toBe('true');
    cleanup();
    frame({ show: 'own' });
    expect(screen.queryByRole('radiogroup', { name: 'Shape' })).toBeNull();
  });

  it('works out the part a frame shows', () => {
    expect(keptPart(2, 1, 'right')).toEqual({ left: 50, top: 0, width: 50, height: 100 });
    expect(keptPart(1, 2, 'bottom')).toEqual({ left: 0, top: 50, width: 100, height: 50 });
    expect(shapeRatio('auto')).toBeNull();
    expect(shapeRatio(undefined)).toBeCloseTo(4 / 3);
  });
});
