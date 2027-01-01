import type { ComponentType, ReactNode } from 'react';
import {
  arrowheadShapeOf,
  arrowheadSizeOf,
  arrowStyleOf,
  arrowThicknessOf,
  type ArrowheadShape,
  type ArrowheadSize,
  type ArrowStyle,
  type ArrowThickness,
} from '@liveworkspace/element-model/arrow-style';
import type {
  ArrowElement,
  ArrowEnds,
  Element,
  TableElement,
} from '@liveworkspace/element-model/element';
import type { TextSize } from '@liveworkspace/model-core/basics';
import type { BorderStyle } from '@liveworkspace/model-core/border-style';
import { ArrowLineControls, ArrowPointerControls } from '../canvas/arrow-controls';
import { MenuAccordionSection, MenuGroupSeparator } from '../primitives/PortalMenu';
import { ContextMenuDivider } from './ContextMenu';
import {
  LineGlyph,
  PointerGlyph,
  TableGlyph,
  TextColourIcon,
  TextGlyph,
} from './context-menu-icons';
import { inkSwatch, shownColour } from './ink-row';
import { MenuToggleRow } from './MenuToggleRow';
import type { Scaffold, StyleSectionParts } from './style-section-parts';
import { BoldIcon, ItalicIcon, StrikethroughIcon, UnderlineIcon } from './text-style-icons';
import { presetPxFor, TextSizeControl } from './TextSizeControl';

/** The menu handlers these sections call: a part of every editor's EditorContextMenuProps. */
export type MultiContentHandlers<P> = {
  colourPalette: P;
  onSetArrowThickness: (v: ArrowThickness) => void;
  onSetArrowStyle: (v: ArrowStyle) => void;
  onSetArrowStrokeStyle: (v: BorderStyle) => void;
  onSetArrowRouteBehind: (v: boolean) => void;
  onSetArrowExactStart: (v: boolean) => void;
  onSetArrowEnds: (v: ArrowEnds) => void;
  onSetArrowheadSize: (v: ArrowheadSize) => void;
  onSetArrowheadShape: (v: ArrowheadShape) => void;
  onToggleTextBold: () => void;
  onToggleTextItalic: () => void;
  onToggleTextUnderline: () => void;
  onToggleTextStrikethrough: () => void;
  onSetTextSize: (size: TextSize) => void;
  onPreviewTextSize: (size: TextSize) => void;
  onPreviewStyleEnd: () => void;
  onToggleTableHeaderRow: () => void;
  onToggleTableHeaderColumn: () => void;
  onToggleTableZebra: () => void;
};

/** An arrow with a caption, or a table: what the Text section formats whole. */
type ContentText = Extract<Element, { type: 'arrow' | 'table' }> & {
  textSize?: TextSize;
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
};

export type MultiContentConfig<P> = Pick<
  StyleSectionParts<P, never>,
  'ColourRow' | 'useSurface'
> & {
  TextToggle: ComponentType<{
    active: boolean;
    label: string;
    onClick: () => void;
    children: ReactNode;
  }>;
  /** The size the words are drawn at, of the arrow or table the menu hands in. */
  drawnSize: (element: never) => TextSize;
  /** The sizes on offer for a kind, where not the control's own. */
  sizeRange?: (type: string) => Parameters<typeof TextSizeControl>[0]['range'];
};

// The menu for several's content group (docs/specs/008-canvas/canvas-and-palette.md): Line and Pointer for its arrows,
// Text for its captions and tables, Table for its tables. Each reads off the first element of its kind and writes to
// every one. Made once per editor at module scope.
export function createMultiContentSections<P extends object>({
  ColourRow,
  TextToggle,
  useSurface,
  drawnSize,
  sizeRange,
}: MultiContentConfig<P>) {
  function MultiContentSections({
    props,
    scaffold,
    arrowSrc,
    textSrc,
    tableSrc,
    ruled,
  }: {
    props: MultiContentHandlers<P>;
    scaffold: Scaffold;
    arrowSrc: ArrowElement | undefined;
    textSrc: ContentText | undefined;
    tableSrc: TableElement | undefined;
    ruled: boolean;
  }) {
    const { sectionProps, colorProps, textColorHandlers } = scaffold;
    const surface = useSurface();
    return (
      <>
        {/* ── Content group: Line / Pointer / Text / Table ── */}
        {(arrowSrc || textSrc || tableSrc) && ruled ? <MenuGroupSeparator /> : null}
        {arrowSrc ? (
          <>
            <MenuAccordionSection title="Line" icon={<LineGlyph />} {...sectionProps('m-line')}>
              <div className="px-3 py-1.5">
                <ArrowLineControls
                  thickness={arrowThicknessOf(arrowSrc)}
                  style={arrowStyleOf(arrowSrc)}
                  strokeStyle={arrowSrc.strokeStyle ?? 'solid'}
                  onSetThickness={props.onSetArrowThickness}
                  onSetStyle={props.onSetArrowStyle}
                  // Hidden in a multi-selection: the row is a toggle
                  // reflecting one arrow's state, and arrows in the
                  // selection can disagree. Set it per arrow.
                  routeBehind={null}
                  exactStart={null}
                  onSetExactStart={props.onSetArrowExactStart}
                  onSetStrokeStyle={props.onSetArrowStrokeStyle}
                  onSetRouteBehind={props.onSetArrowRouteBehind}
                />
              </div>
            </MenuAccordionSection>
            <MenuAccordionSection
              title="Pointer"
              icon={<PointerGlyph />}
              {...sectionProps('m-pointer')}
            >
              <div className="px-3 py-1.5">
                <ArrowPointerControls
                  ends={arrowSrc.arrowEnds ?? 'to'}
                  headSize={arrowheadSizeOf(arrowSrc)}
                  headShape={arrowheadShapeOf(arrowSrc)}
                  onSetEnds={props.onSetArrowEnds}
                  onSetHeadSize={props.onSetArrowheadSize}
                  onSetHeadShape={props.onSetArrowheadShape}
                />
              </div>
            </MenuAccordionSection>
          </>
        ) : null}
        {/* Text, whole-element label formatting for labelled arrows /
                  every cell of the selection's tables, mirroring the single
                  menu's content Text section. */}
        {textSrc ? (
          <MenuAccordionSection title="Text" icon={<TextGlyph />} {...sectionProps('m-text')}>
            {textSrc.type === 'table' ? (
              <p className="px-3 pt-1.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Applies to every cell.
              </p>
            ) : null}
            <div className="flex gap-1 px-2 py-1.5">
              <TextToggle active={!!textSrc.textBold} label="Bold" onClick={props.onToggleTextBold}>
                <BoldIcon />
              </TextToggle>
              <TextToggle
                active={!!textSrc.textItalic}
                label="Italic"
                onClick={props.onToggleTextItalic}
              >
                <ItalicIcon />
              </TextToggle>
              <TextToggle
                active={!!textSrc.textUnderline}
                label="Underline"
                onClick={props.onToggleTextUnderline}
              >
                <UnderlineIcon />
              </TextToggle>
              <TextToggle
                active={!!textSrc.textStrikethrough}
                label="Strikethrough"
                onClick={props.onToggleTextStrikethrough}
              >
                <StrikethroughIcon />
              </TextToggle>
            </div>
            <TextSizeControl
              current={drawnSize(textSrc as never)}
              range={sizeRange?.(textSrc.type)}
              presetPx={presetPxFor(textSrc.type)}
              onSet={props.onSetTextSize}
              onPreview={props.onPreviewTextSize}
              onPreviewEnd={props.onPreviewStyleEnd}
            />
            <ContextMenuDivider />
            <ColourRow
              label="Colour"
              icon={<TextColourIcon />}
              value={shownColour(textSrc, 'text', surface, '#0f172a')}
              ink={inkSwatch(textSrc, 'text', surface)}
              {...textColorHandlers}
              {...colorProps('m-content-text')}
              {...props.colourPalette}
            />
          </MenuAccordionSection>
        ) : null}
        {/* Table, header row / column + zebra, applied to every table
                  in the selection (the single menu's Table section,
                  selection-wide). */}
        {tableSrc ? (
          <MenuAccordionSection title="Table" icon={<TableGlyph />} {...sectionProps('m-table')}>
            <MenuToggleRow
              label="Header Row"
              description="Style the first row as a header."
              checked={tableSrc.headerRow ?? false}
              onToggle={props.onToggleTableHeaderRow}
            />
            <ContextMenuDivider />
            <MenuToggleRow
              label="Header Column"
              description="Style the first column as a header."
              checked={tableSrc.headerColumn ?? false}
              onToggle={props.onToggleTableHeaderColumn}
            />
            <ContextMenuDivider />
            <MenuToggleRow
              label="Zebra Striping"
              description="Tint alternate body rows."
              checked={tableSrc.zebra ?? false}
              onToggle={props.onToggleTableZebra}
            />
          </MenuAccordionSection>
        ) : null}
      </>
    );
  }
  return MultiContentSections;
}
