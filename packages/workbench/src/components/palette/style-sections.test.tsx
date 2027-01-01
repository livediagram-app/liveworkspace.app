// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';
import type { ArrowElement, BoxedElement, Element } from '@liveworkspace/element-model/element';
import { describe, expect, it, vi } from 'vitest';
import { createElementColourBorderSections } from './ElementColourBorderSections';
import { createMultiContentSections } from './MultiContentSections';
import { createMultiStyleSections } from './MultiStyleSections';
import { useNoTextContrast, type StyleSectionHandlers } from './style-section-parts';
import { useContextMenuScaffold } from './useContextMenuScaffold';

// Which rows the element menu and the menu for several show for what is selected, and what each shows
// (docs/specs/008-canvas/canvas-and-palette.md), over plain rows here.

type Palette = { presets: string[] };
type Row = { label: string; value: string; onToggle: () => void; contrast?: string; ink?: string };
const parts = {
  ColourRow: ({ label, value, onToggle, contrast, ink }: Row & Palette) => (
    <button
      data-row={label}
      data-value={value}
      data-contrast={contrast}
      data-ink={ink}
      onClick={onToggle}
    >
      {label}
    </button>
  ),
  BorderControls: (p: { strokeWidth: string; strokeStyle: string; radius: string | null }) => (
    <output data-testid="border">{[p.strokeWidth, p.strokeStyle, p.radius].join(' ')}</output>
  ),
  FinishSection: ({ finish }: { finish?: string }) => (
    <output data-testid="finish">{finish}</output>
  ),
  useSurface: () => 'light' as const,
  useTextContrast: (els: readonly Element[], open: boolean) =>
    open ? els.map((e) => e.id).join() : undefined,
  defaultFillColor: () => 'fill',
  defaultStrokeColor: (el: { id: string }) => (el.id === 'bare' ? 'transparent' : 'stroke'),
  defaultTextColor: () => 'text',
  supportsShadow: (el: Element) => el.type === 'shape',
};
const calls = () => {
  const made = new Map<string, ReturnType<typeof vi.fn>>();
  return new Proxy({} as Record<string, ReturnType<typeof vi.fn>>, {
    get: (_t, name: string) => {
      if (name === 'elementStyle')
        return { preview: vi.fn(), end: vi.fn(), commit: vi.fn(), burst: vi.fn() };
      if (name === 'colourPalette') return { presets: [] };
      if (!made.has(name)) made.set(name, vi.fn());
      return made.get(name);
    },
  });
};
type Handlers = StyleSectionHandlers<Palette>;

const shape = (over: object = {}) =>
  ({
    id: 's',
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    ...over,
  }) as BoxedElement;
const icon = (over: object = {}) => shape({ id: 'i', shape: 'icon', iconId: 'house', ...over });
const tableEl = (over: object = {}) =>
  ({
    id: 't',
    type: 'table',
    x: 0,
    y: 0,
    width: 9,
    height: 9,
    cells: [['a']],
    ...over,
  }) as BoxedElement;
const arrow = (over: object = {}) =>
  ({
    id: 'a',
    type: 'arrow',
    from: { kind: 'free', x: 0, y: 0 },
    to: { kind: 'free', x: 9, y: 9 },
    ...over,
  }) as ArrowElement;

const section = (name: string) => screen.queryByRole('button', { name: new RegExp(`^${name}`) });
const open = (name: string) => fireEvent.click(section(name)!);
const rows = () =>
  Object.fromEntries(
    [...document.querySelectorAll<HTMLElement>('[data-row]')].map((n): [string, string] => [
      n.dataset.row ?? '',
      n.dataset.value ?? '',
    ]),
  );
const row = (label: string) => document.querySelector<HTMLElement>(`[data-row="${label}"]`)!;

describe('the element menu’s Colours, Border and looks', () => {
  const Single = createElementColourBorderSections<Palette, string>(parts);
  const Covered = createElementColourBorderSections<Palette, undefined>({
    ...parts,
    useTextContrast: useNoTextContrast,
    useShadowUnseen: () => true,
  });
  function show(
    target: Element,
    over: Partial<ComponentProps<typeof Single>> = {},
    View: typeof Single | typeof Covered = Single,
  ) {
    const props = calls();
    const onClose = vi.fn();
    function Menu() {
      const s = useContextMenuScaffold(props as never);
      return (
        <View
          {...s}
          props={props as unknown as Handlers}
          target={target}
          boxed={target.type !== 'arrow'}
          isIcon={false}
          isChart={false}
          borderable={target.type !== 'arrow'}
          onClose={onClose}
          {...over}
        />
      );
    }
    render(<Menu />);
    return { props, onClose };
  }

  it('colours an arrow’s line and its heads, which follow the line until set', () => {
    show(arrow({ strokeColor: '#111111' }));
    open('Colours');
    expect(rows()).toEqual({ Line: '#111111', Pointer: '#111111' });
    expect(section('Border')).toBeNull();
  });

  it('gives a plain arrow the paper’s ink, and heads their own colour', () => {
    show(arrow({ arrowheadColor: '#ff0000' }));
    open('Colours');
    expect(rows().Pointer).toBe('#ff0000');
    expect(rows().Line).toMatch(/^(#|rgb)/);
    const { props, onClose } = show(arrow());
    fireEvent.click(screen.getAllByRole('button', { name: /^Colours/ }).at(-1)!);
    expect(row('Pointer').dataset.value).toMatch(/^(#|rgb)/);
    fireEvent.click(screen.getAllByText('Reset to Theme').at(-1)!);
    expect(props.onResetColors).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows a shape’s own colours, else what it is drawn in, and judges its text as the row opens', () => {
    const { props, onClose } = show(shape({ fillColor: '#00ff00' }));
    open('Colours');
    expect(rows()).toMatchObject({ Text: 'text', Background: '#00ff00', Border: 'stroke' });
    expect(row('Text').dataset.contrast).toBeUndefined();
    fireEvent.click(row('Text'));
    expect(row('Text').dataset.contrast).toBe('s');
    fireEvent.click(screen.getByText('Reset to Theme'));
    expect(props.onResetColors).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('falls back to the default fill, and colours a table’s heading', () => {
    show(shape());
    open('Colours');
    expect(rows().Background).toBe('fill');
    show(tableEl());
    fireEvent.click(screen.getAllByRole('button', { name: /^Colours/ }).at(-1)!);
    expect(row('Heading').dataset.value).toBe('transparent');
  });

  it('names an icon’s colour for its glyph, and offers none on a brand mark', () => {
    show(icon(), { isIcon: true });
    open('Colours');
    expect(rows()).toHaveProperty('Icon');
    cleanup();
    show(icon({ iconId: 'aws-lambda' }), { isIcon: true });
    open('Colours');
    expect(rows()).not.toHaveProperty('Icon');
  });

  it('offers a border’s defaults by kind, a radius only where corners round', () => {
    show(shape());
    open('Border');
    expect(screen.getByTestId('border').textContent).toMatch(/^medium solid \w+$/);
    cleanup();
    show(tableEl());
    open('Border');
    expect(screen.getByTestId('border').textContent).toBe('thin solid ');
    cleanup();
    show(shape(), { isChart: true });
    expect([section('Colours'), section('Border')]).toEqual([null, null]);
  });

  it('offers a shadow and a finish to what takes them, no shadow nobody would see', () => {
    show(shape({ finish: 'marker' }));
    expect(section('Shadow')).not.toBeNull();
    expect(screen.getByTestId('finish').textContent).toBe('marker');
    cleanup();
    show(shape(), {}, Covered);
    expect(section('Shadow')).toBeNull();
    cleanup();
    show({ id: 'v', type: 'video', x: 0, y: 0, width: 1, height: 1 });
    expect(screen.queryByTestId('finish')).toBeNull();
  });
});

describe('the menu for several’s looks', () => {
  const Multi = createMultiStyleSections<Palette, string, { onReplay: () => void }>({
    ...parts,
    AnimationSections: ({ elements }: { elements: readonly Element[] }) => (
      <output data-testid="animated">{elements.map((e) => e.id).join()}</output>
    ),
    IconSizeTiles: ({ value }) => <output data-testid="size">{value}</output>,
    IconWeightTiles: ({ value, iconId }) => (
      <output data-testid="weight">{`${iconId} ${value}`}</output>
    ),
    drawsAsIcon: (el) => el.shape === 'icon',
  });
  type Over = Partial<ComponentProps<typeof Multi>>;
  function show(part: 'style' | 'motion', over: Over = {}) {
    const props = calls();
    const onClose = vi.fn();
    function Menu() {
      const scaffold = useContextMenuScaffold(props as never);
      return (
        <Multi
          part={part}
          props={props as never}
          scaffold={scaffold}
          boxedSel={[]}
          arrowSrc={undefined}
          colourable
          textSrc={undefined}
          textSel={[]}
          fillSrc={undefined}
          strokeSrc={undefined}
          borderableSel={false}
          borderSrc={undefined}
          radiusSrc={undefined}
          shadowSrc={undefined}
          techIconSrc={undefined}
          onClose={onClose}
          {...over}
        />
      );
    }
    render(<Menu />);
    return { props, onClose };
  }
  const one = shape();

  it('reads each colour off the first element that takes it', () => {
    const { props, onClose } = show('style', {
      boxedSel: [one],
      textSrc: one,
      textSel: [one, shape({ id: 's2' })],
      fillSrc: one,
      strokeSrc: one,
      arrowSrc: arrow(),
    });
    open('Colours');
    expect(rows()).toEqual({ Text: 'text', Background: 'fill', Border: 'stroke' });
    fireEvent.click(row('Text'));
    expect(row('Text').dataset.contrast).toBe('s,s2');
    fireEvent.click(screen.getByText('Reset to Theme'));
    expect(props.onResetColors).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('animated')).toBeNull();
  });

  it('colours the line where only arrows are selected', () => {
    show('style', { arrowSrc: arrow({ strokeColor: '#123456' }) });
    open('Colours');
    expect(rows()).toEqual({ Line: '#123456' });
    expect(screen.getByTestId('finish')).toBeTruthy();
    cleanup();
    show('style', { colourable: false });
    expect(section('Colours')).toBeNull();
    cleanup();
    show('style');
    open('Colours');
    expect(rows()).toEqual({});
  });

  it('offers a border, with an accent edge where one can go, and a shadow', () => {
    show('style', { borderableSel: true });
    open('Border');
    expect(screen.getByTestId('border').textContent).toBe('medium solid ');
    expect(screen.queryByText('Accent Edge')).toBeNull();
    cleanup();
    show('style', {
      boxedSel: [one],
      borderableSel: true,
      borderSrc: { type: 'shape', strokeWidth: 'thick', strokeStyle: 'dashed' },
      radiusSrc: one as never,
      shadowSrc: {},
    });
    open('Border');
    expect(screen.getByTestId('border').textContent).toMatch(/^thick dashed \w+$/);
    expect(screen.getByLabelText('Left Accent Edge')).toBeTruthy();
    expect(section('Shadow')).not.toBeNull();
  });

  it('animates the selection, arrows with it, and sizes or weighs its icons', () => {
    show('motion', {
      boxedSel: [one, icon()],
      arrowSrc: arrow(),
      techIconSrc: icon({ iconId: 'aws-lambda' }) as never,
    });
    expect(screen.getByTestId('animated').textContent).toBe('s,i,a');
    open('Icon');
    expect(screen.getByTestId('size').textContent).toBe('md');
    open('Weight');
    expect(screen.getByTestId('weight').textContent).toBe('house regular');
    expect(section('Colours')).toBeNull();
    cleanup();
    show('motion', { boxedSel: [icon({ iconWeight: 'bold', iconId: 'aws-lambda' })] });
    expect(screen.getByTestId('animated').textContent).toBe('i');
    expect(section('Weight')).toBeNull();
  });
});

describe('the menu for several’s content', () => {
  const Content = createMultiContentSections<Palette>({
    ColourRow: parts.ColourRow,
    useSurface: parts.useSurface,
    TextToggle: ({
      active,
      label,
      onClick,
      children,
    }: {
      active: boolean;
      label: string;
      onClick: () => void;
      children: ReactNode;
    }) => (
      <button aria-pressed={active} aria-label={label} onClick={onClick}>
        {children}
      </button>
    ),
    drawnSize: (el: { textSize?: 'lg' }) => el.textSize ?? 'sm',
  });
  type Over = Partial<ComponentProps<typeof Content>>;
  function show(over: Over = {}) {
    const props = calls();
    function Menu() {
      return (
        <Content
          props={props as never}
          scaffold={useContextMenuScaffold(props as never)}
          arrowSrc={undefined}
          textSrc={undefined}
          tableSrc={undefined}
          ruled={false}
          {...over}
        />
      );
    }
    const { container } = render(<Menu />);
    return { props, container };
  }

  it('is empty with no arrow, caption or table, and ruled off only under other rows', () => {
    expect(show({ ruled: true }).container.childElementCount).toBe(0);
    const plain = show({ arrowSrc: arrow() }).container.childElementCount;
    expect(show({ arrowSrc: arrow(), ruled: true }).container.childElementCount).toBe(plain + 1);
    expect(show({ tableSrc: tableEl() as never, ruled: true }).container.childElementCount).toBe(2);
    expect(show({ textSrc: arrow(), ruled: true }).container.childElementCount).toBe(2);
  });

  it('sets an arrow’s line and heads', () => {
    show({ arrowSrc: arrow() });
    open('Line');
    open('Pointer');
    expect(screen.queryByText('Exact Start')).toBeNull();
    cleanup();
    show({ arrowSrc: arrow({ strokeStyle: 'dashed', arrowEnds: 'both' }) });
    open('Line');
    expect(section('Pointer')).not.toBeNull();
    open('Pointer');
  });

  it('formats a caption whole, a table’s cells all at once', () => {
    const { props } = show({ textSrc: arrow({ textBold: true }) });
    open('Text');
    expect(screen.queryByText('Applies to every cell.')).toBeNull();
    expect(screen.getByLabelText('Bold').getAttribute('aria-pressed')).toBe('true');
    for (const [label, handler] of [
      ['Bold', 'onToggleTextBold'],
      ['Italic', 'onToggleTextItalic'],
      ['Underline', 'onToggleTextUnderline'],
      ['Strikethrough', 'onToggleTextStrikethrough'],
    ] as const) {
      fireEvent.click(screen.getByLabelText(label));
      expect(props[handler]).toHaveBeenCalledTimes(1);
    }
    expect(rows()).toEqual({ Colour: '#0f172a' });
    cleanup();
    show({ textSrc: tableEl() as never });
    open('Text');
    expect(screen.getByText('Applies to every cell.')).toBeTruthy();
  });

  it('switches a table’s header row, header column and stripes', () => {
    const { props } = show({
      tableSrc: tableEl({ zebra: true, headerRow: true, headerColumn: true }) as never,
    });
    open('Table');
    for (const [label, handler] of [
      ['Header Row', 'onToggleTableHeaderRow'],
      ['Header Column', 'onToggleTableHeaderColumn'],
      ['Zebra Striping', 'onToggleTableZebra'],
    ] as const) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(label) }));
      expect(props[handler]).toHaveBeenCalledTimes(1);
    }
    cleanup();
    show({ tableSrc: tableEl() as never });
    open('Table');
    expect(screen.getByRole('button', { name: /Zebra/ }).getAttribute('aria-pressed')).toBe(
      'false',
    );
  });
});
