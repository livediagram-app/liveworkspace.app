import type { ComponentType } from 'react';
import { supportsAccentEdge } from '@liveworkspace/element-model/accent-edge';
import {
  defaultArrowStrokeColor,
  shownBorderRadius,
} from '@liveworkspace/element-model/element-colours';
import { supportsFinish } from '@liveworkspace/element-model/finish';
import type {
  ArrowElement,
  BoxedElement,
  Element,
  ShapeElement,
} from '@liveworkspace/element-model/element';
import type { ElementShadow } from '@liveworkspace/element-model/shadow';
import type { BorderStroke, BorderStyle } from '@liveworkspace/model-core/border-style';
import type { IconSize } from '@liveworkspace/model-core/icon-size';
import { DEFAULT_ICON_WEIGHT, type IconWeight } from '@liveworkspace/model-core/icon-weight';
import { resolveOwnFinish } from './FinishSection';
import {
  styleOps,
  styleRules,
  type Scaffold,
  type StyleSectionHandlers,
  type StyleSectionParts,
} from './style-section-parts';
import { BorderColourIcon, FillColourIcon, TextColourIcon } from './context-menu-icons';
import { isTechIconId } from '../../lib/tech-icons';
import { BorderGlyph, IconCategoryGlyph, PaletteMenuIcon } from './context-menu-icons';
import { MenuAccordionSection, MenuActionButton } from '../primitives/PortalMenu';
import { ShadowSection } from './ShadowSection';
import { AccentEdgeRow } from './AccentEdgeRow';
import { inkSwatch, shownColour } from './ink-row';

// The multi-selection menu's style + motion sections (docs/specs/008-canvas/canvas-and-palette.md), each
// applying selection-wide with display values read off the first
// matching member. Rendered in two parts so the parent can fold the
// 'style' half (Colours / Border) into the Style side-flyout alongside
// the preset sections, mirroring the single-element menu, while the
// 'motion' half (Animation / arrow Animation / tech-icon size) stays a
// top-level row set. The parent derives the per-kind sources once and
// passes them with the shared accordion / colour scaffold so every
// section folds into the same exclusive set.
export type MultiStyleHandlers<P> = StyleSectionHandlers<P> & {
  onSetIconSize: (size: IconSize) => void;
  onPreviewIconSize: (size: IconSize) => void;
  onSetIconWeight: (weight: IconWeight) => void;
  onPreviewIconWeight: (weight: IconWeight) => void;
};

type Props<P, H> = {
  part: 'style' | 'motion';
  props: MultiStyleHandlers<P> & H;
  scaffold: Scaffold;
  boxedSel: BoxedElement[];
  arrowSrc: ArrowElement | undefined;
  colourable: boolean;
  textSrc: Element | undefined;
  // Every member the Text row colours, judged together for its readability hint (the worst counts).
  textSel: readonly BoxedElement[];
  fillSrc: BoxedElement | undefined;
  strokeSrc: BoxedElement | undefined;
  borderableSel: boolean;
  borderSrc: { strokeWidth?: BorderStroke; strokeStyle?: BorderStyle; type: string } | undefined;
  // First member whose kind rounds corners, gates + feeds the Radius
  // grid, mirroring the single menu's supportsBorderRadius branch.
  radiusSrc: ShapeElement | undefined;
  // First shadow-supporting member (docs/specs/008-canvas/element-shadows.md), gates + feeds the Shadow
  // section, mirroring the single menu's supportsShadow branch.
  shadowSrc: { shadow?: ElementShadow } | undefined;
  techIconSrc: ShapeElement | undefined;
  onClose: () => void;
};

/** `H` is what the editor's animation sections call. */
export type MultiStyleConfig<P, C, H> = StyleSectionParts<P, C> & {
  AnimationSections: ComponentType<{
    elements: never;
    keyPrefix: 'm-';
    sectionProps: Scaffold['sectionProps'];
    flyoutProps: Scaffold['flyoutProps'];
    handlers: H;
  }>;
  IconSizeTiles: ComponentType<{
    value: IconSize;
    onSet: (size: IconSize) => void;
    onPreview?: (size: IconSize) => void;
    onPreviewEnd?: () => void;
  }>;
  IconWeightTiles: ComponentType<{
    iconId: string | undefined;
    value: IconWeight;
    onSet: (weight: IconWeight) => void;
    onPreview?: (weight: IconWeight) => void;
    onPreviewEnd?: () => void;
  }>;
  /** Whether a shape is drawn as an icon, so it takes a Weight and no Border. */
  drawsAsIcon: (element: ShapeElement) => boolean;
};

/** The sections, made once per editor at module scope. */
export function createMultiStyleSections<P extends object, C, H>(
  config: MultiStyleConfig<P, C, H>,
) {
  const { ColourRow, BorderControls, FinishSection, useSurface, drawsAsIcon } = config;
  const { IconSizeTiles, IconWeightTiles } = config;
  // Its elements are the ones the editor's own menu hands in.
  const AnimationSections = config.AnimationSections as ComponentType<{
    elements: readonly Element[];
    keyPrefix: 'm-';
    sectionProps: Scaffold['sectionProps'];
    flyoutProps: Scaffold['flyoutProps'];
    handlers: H;
  }>;
  const { useTextContrast, defaultFillColor, defaultStrokeColor, defaultTextColor } =
    styleRules(config);
  function MultiStyleSections({
    part,
    props,
    scaffold,
    boxedSel,
    arrowSrc,
    colourable,
    textSrc,
    textSel,
    fillSrc,
    strokeSrc,
    borderableSel,
    borderSrc,
    radiusSrc,
    shadowSrc,
    techIconSrc,
    onClose,
  }: Props<P, H>) {
    const { sectionProps, colorProps, textColorHandlers, fillColorHandlers, strokeColorHandlers } =
      scaffold;
    // As in the single-element menu: a swatch reads the canvas's ink for any
    // element that carries no colour of its own (each product's 007-editor spec).
    const surface = useSurface();
    // Whether the text reads on every member's ground, judged only while the Text row's picker is open.
    const textContrast = useTextContrast(textSel, part === 'style' && colorProps('m-text').open);
    // The accent edge (docs/specs/008-canvas/accent-edge.md) reads off the first member that takes one.
    const accentEdgeSrc = boxedSel.find(supportsAccentEdge);
    // First member that takes a finish (shape, arrow, text, sticky, table): gates + feeds the Finish tiles,
    // whose commit sets every such member (docs/specs/008-canvas/finish.md).
    const finishSrc = [...boxedSel, ...(arrowSrc ? [arrowSrc] : [])].find(supportsFinish);
    // First line-art icon: gates + feeds the Weight row, which applies to every line-art icon.
    const lineIconSrc = boxedSel.find(
      (el): el is ShapeElement =>
        el.type === 'shape' && drawsAsIcon(el) && !isTechIconId(el.iconId),
    );
    return (
      <>
        {/* Animation (docs/specs/028-animation/element-animations.md): one category per animation set in
          the selection, each applying to that set's members only. */}
        {part === 'motion' ? (
          <AnimationSections
            elements={arrowSrc ? [...boxedSel, arrowSrc] : boxedSel}
            keyPrefix="m-"
            sectionProps={sectionProps}
            flyoutProps={scaffold.flyoutProps}
            handlers={props}
          />
        ) : null}
        {part === 'style' && colourable ? (
          <MenuAccordionSection
            title="Colours"
            icon={<PaletteMenuIcon />}
            {...sectionProps('m-colours')}
          >
            {textSrc ? (
              <ColourRow
                label="Text"
                icon={<TextColourIcon />}
                value={shownColour(
                  textSrc,
                  'text',
                  surface,
                  defaultTextColor(textSrc as BoxedElement, surface),
                )}
                ink={inkSwatch(textSrc, 'text', surface)}
                contrast={textContrast}
                {...textColorHandlers}
                {...colorProps('m-text')}
                {...props.colourPalette}
              />
            ) : null}
            {fillSrc ? (
              <ColourRow
                label="Background"
                tone="soft"
                icon={<FillColourIcon />}
                value={fillSrc.fillColor ?? defaultFillColor(fillSrc, surface)}
                {...fillColorHandlers}
                {...colorProps('m-bg')}
                {...props.colourPalette}
              />
            ) : null}
            {strokeSrc ? (
              <ColourRow
                label="Border"
                icon={<BorderColourIcon />}
                value={shownColour(
                  strokeSrc,
                  'line',
                  surface,
                  defaultStrokeColor(strokeSrc, surface),
                )}
                ink={inkSwatch(strokeSrc, 'line', surface)}
                {...strokeColorHandlers}
                {...colorProps('m-border')}
                {...props.colourPalette}
              />
            ) : arrowSrc ? (
              // Arrow-only selection: no boxed stroke member, so the stroke
              // setter surfaces as the arrows' Line swatch (same control the
              // single-arrow menu shows). Mixed selections use the Border row
              // above, its setter recolours the arrows too.
              <ColourRow
                label="Line"
                icon={<BorderColourIcon />}
                value={shownColour(arrowSrc, 'line', surface, defaultArrowStrokeColor(surface))}
                ink={inkSwatch(arrowSrc, 'line', surface)}
                {...strokeColorHandlers}
                {...colorProps('m-border')}
                {...props.colourPalette}
              />
            ) : null}
            <div className="px-2 pb-1 pt-1.5">
              <MenuActionButton
                label="Reset to Theme"
                onClick={() => {
                  props.onResetColors();
                  onClose();
                }}
              />
            </div>
          </MenuAccordionSection>
        ) : null}
        {part === 'style' && borderableSel ? (
          <MenuAccordionSection
            title="Border"
            icon={<BorderGlyph />}
            {...sectionProps('m-border-style')}
          >
            <BorderControls
              strokeWidth={borderSrc?.strokeWidth ?? 'medium'}
              strokeStyle={borderSrc?.strokeStyle ?? 'solid'}
              radius={radiusSrc ? shownBorderRadius(radiusSrc) : null}
              onCommitBorderStroke={props.onCommitBorderStroke}
              onPreviewBorderStroke={props.onPreviewBorderStroke}
              onCommitBorderStyle={props.onCommitBorderStyle}
              onPreviewBorderStyle={props.onPreviewBorderStyle}
              onCommitBorderRadius={props.onCommitBorderRadius}
              onPreviewBorderRadius={props.onPreviewBorderRadius}
              onPreviewStyleEnd={props.onPreviewStyleEnd}
            />
            {accentEdgeSrc ? (
              <AccentEdgeRow
                ColourRow={ColourRow}
                target={accentEdgeSrc}
                ops={styleOps(props)}
                borderColour={
                  accentEdgeSrc.strokeColor ?? defaultStrokeColor(accentEdgeSrc, surface)
                }
                colourOpen={colorProps('m-accent-edge').open}
                onToggleColour={colorProps('m-accent-edge').onToggle}
                colourPalette={props.colourPalette}
              />
            ) : null}
          </MenuAccordionSection>
        ) : null}
        {/* Shadow (docs/specs/008-canvas/element-shadows.md), presets + sliders, selection-wide like Border.
          Reads off the first shadow-supporting member. */}
        {part === 'style' && shadowSrc ? (
          <ShadowSection
            shadow={shadowSrc.shadow}
            section={sectionProps('m-shadow')}
            onSetShadow={props.onSetShadow}
            onCommitPreset={props.onCommitShadow}
            onPreviewPreset={props.onPreviewShadow}
            onPreviewEnd={props.onPreviewStyleEnd}
          />
        ) : null}
        {/* Finish (docs/specs/008-canvas/finish.md): how the element is drawn, last in the style band. */}
        {part === 'style' && finishSrc ? (
          <FinishSection
            finish={resolveOwnFinish(finishSrc)}
            section={sectionProps('m-finish')}
            onCommit={props.onCommitFinish}
            onPreview={props.onPreviewFinish}
            onPreviewEnd={props.onPreviewStyleEnd}
          />
        ) : null}
        {/* Icon, a Technology icon's fixed tile size (docs/specs/010-palette/technology-icons.md), when
          the selection holds any; applies to every tech icon in it. */}
        {part === 'motion' && techIconSrc ? (
          <MenuAccordionSection
            title="Icon"
            icon={<IconCategoryGlyph />}
            {...sectionProps('m-icon-size')}
          >
            <IconSizeTiles
              value={techIconSrc.iconSize ?? 'md'}
              onSet={props.onSetIconSize}
              onPreview={props.onPreviewIconSize}
              onPreviewEnd={props.onPreviewStyleEnd}
            />
          </MenuAccordionSection>
        ) : null}
        {/* Weight, every line-art icon in the selection (docs/specs/004-interface-design/iconography.md). */}
        {part === 'motion' && lineIconSrc ? (
          <MenuAccordionSection
            title="Weight"
            icon={<IconCategoryGlyph />}
            {...sectionProps('m-icon-weight')}
          >
            <IconWeightTiles
              iconId={lineIconSrc.iconId}
              value={lineIconSrc.iconWeight ?? DEFAULT_ICON_WEIGHT}
              onSet={props.onSetIconWeight}
              onPreview={props.onPreviewIconWeight}
              onPreviewEnd={props.onPreviewStyleEnd}
            />
          </MenuAccordionSection>
        ) : null}
      </>
    );
  }
  return MultiStyleSections;
}
