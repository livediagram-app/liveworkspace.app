import { CombineOpGlyph, CombineTiles } from '@/components/canvas/CombineMenu';
import { MirrorCopyGlyph } from '@/components/canvas/logo-glyphs';
import { AlignLeftGlyph, AlignRows } from '@liveworkspace/workbench/components/canvas/AlignMenu';
import {
  holdsAsContainer,
  rotationOf,
  supportsRotation,
  takesContainerSwitch,
  type BoxedElement,
  type Element,
  type ShapeElement,
} from '@livedesign/design';
import { ContextMenuDivider } from '@liveworkspace/workbench/components/palette/ContextMenu';
import { onMouseHover } from '@liveworkspace/workbench/components/primitives/hover-preview';
import { SizeButton } from '@liveworkspace/workbench/components/palette/palette-buttons';
import {
  ActsAsMenuIcon,
  AspectLockMenuIcon,
  LayerDownIcon,
  LayersGlyph,
  LayerUpIcon,
  RotationGlyph,
  RotationMenuIcon,
  SquareMenuIcon,
} from '@liveworkspace/workbench/components/palette/context-menu-icons';
import {
  MenuAccordionSection,
  MenuActionButton,
  MenuActionRow,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { MenuTile, MenuTileGrid } from '@liveworkspace/workbench/components/primitives/MenuTiles';
import { OpacityRow } from '@/components/palette/context-menu-rows';
import { ShapeIcon } from '@/components/primitives/shape-icon';
import { shapeKindLabel } from '@/lib/element-names';
import { COMMON_SHAPES, ROTATION_ANGLES } from './context-menu-constants';
import type { EditorContextMenuProps } from './EditorContextMenu.types';
import type { useContextMenuScaffold } from '@liveworkspace/workbench/components/palette/useContextMenuScaffold';
import { Switch } from '@livedesign/ui';
import { ActsAsRows } from '@liveworkspace/workbench/components/palette/ActsAsRows';

type Scaffold = ReturnType<typeof useContextMenuScaffold>;

// The multi-selection menu's placement group (Layer / Shape / Rotation),
// split out of MultiSelectionContextMenu: front/back + opacity + the
// aspect lock, the morph-to-a-common-kind grid, and the snap-angle
// rotation tiles — each reading its display value off the first
// matching member and writing selection-wide, like the host's other
// section files.
export function MultiPlacementSections({
  props,
  sel,
  boxedSel,
  morphable,
  sectionProps,
  onClose,
}: {
  props: EditorContextMenuProps;
  sel: Element[];
  boxedSel: BoxedElement[];
  morphable: ShapeElement[];
  sectionProps: Scaffold['sectionProps'];
  onClose: () => void;
}) {
  const morphSrc = morphable[0];
  const morphIds = morphable.map((el) => el.id);
  // The members that turn: a pointer note or an annotation marker does not (supportsRotation), so a selection of only
  // those offers no Rotation, and the active tile reads a member that turns.
  const turnable = boxedSel.filter(supportsRotation);
  // The first closed shape names the Container switch's state; the switch writes every member that takes it.
  const containerSrc = boxedSel.find(takesContainerSwitch);
  return (
    <>
      {/* Align and Distribute (docs/specs/008-canvas/align-and-distribute.md "Where it is"): the selection bar's
          Align menu, here as the placement band's first category. */}
      {props.onAlign ? (
        <MenuAccordionSection title="Align" icon={<AlignLeftGlyph />} {...sectionProps('m-align')}>
          <AlignRows
            distribute={!!props.alignDistribute}
            onAlign={(action) => {
              onClose();
              props.onAlign!(action);
            }}
          />
        </MenuAccordionSection>
      ) : null}
      {/* Combine (docs/specs/007-editor/logo-pages.md "Combine"): shapes on a logo page into one. */}
      {props.onCombine ? (
        <MenuAccordionSection
          title="Combine"
          icon={<CombineOpGlyph op="unite" size={16} />}
          {...sectionProps('m-combine')}
        >
          <CombineTiles
            onCombine={(op) => {
              onClose();
              props.onCombine!(op);
            }}
          />
        </MenuAccordionSection>
      ) : null}
      {/* Mirror Copy on a logo page (docs/specs/007-editor/logo-pages.md "Mirror"). */}
      {props.onMirrorCopy ? (
        <MenuActionRow
          icon={<MirrorCopyGlyph />}
          label="Mirror Copy"
          onClick={() => {
            onClose();
            props.onMirrorCopy!();
          }}
        />
      ) : null}
      {/* Layer — front/back, opacity and (for boxed members) the
                  aspect-ratio lock, selection-wide, mirroring the single
                  menu's pinned-first Layer section. */}
      <MenuAccordionSection title="Layer" icon={<LayersGlyph />} {...sectionProps('m-layer')}>
        <MenuTileGrid cols={2}>
          <MenuTile icon={<LayerUpIcon />} label="Bring to Front" onClick={props.onBringToFront} />
          <MenuTile icon={<LayerDownIcon />} label="Send to Back" onClick={props.onSendToBack} />
        </MenuTileGrid>
        <ContextMenuDivider />
        <OpacityRow
          value={(sel[0] as { opacity?: number } | undefined)?.opacity ?? 1}
          onChange={props.onSetOpacity}
        />
        {boxedSel.length ? (
          <>
            <ContextMenuDivider />
            <button
              type="button"
              onClick={props.onToggleAspectLock}
              aria-pressed={!!boxedSel[0]!.aspectLocked}
              className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span className="flex items-center gap-2">
                <span className="text-slate-400 dark:text-slate-400">
                  <AspectLockMenuIcon />
                </span>
                Lock Aspect Ratio
              </span>
              <Switch presentational size="sm" checked={!!boxedSel[0]!.aspectLocked} />
            </button>
          </>
        ) : null}
      </MenuAccordionSection>
      {/* Shape — morph every morphable member to a common kind. */}
      {morphSrc ? (
        <MenuAccordionSection title="Shape" icon={<SquareMenuIcon />} {...sectionProps('m-shape')}>
          <div className="grid grid-cols-4 gap-1 px-2 py-1.5">
            {COMMON_SHAPES.map((kind) => (
              <SizeButton
                key={kind}
                label={shapeKindLabel(kind)}
                active={morphSrc.shape === kind}
                onClick={() => props.onSetShapeKind(morphIds, kind)}
                onPointerEnter={onMouseHover(() => props.onPreviewShapeKind(morphIds, kind))}
                onPointerLeave={onMouseHover(props.onPreviewStyleEnd)}
              >
                <ShapeIcon kind={kind} />
              </SizeButton>
            ))}
          </div>
          <div className="px-2 pb-1.5 pt-0.5">
            <MenuActionButton
              label="Reset Aspect Ratio"
              onClick={() => {
                props.onResetAspectRatio();
                onClose();
              }}
            />
          </div>
        </MenuAccordionSection>
      ) : null}
      {/* Acts As > Container (docs/specs/008-canvas/canvas-and-palette.md "A closed shape can hold things too"). */}
      {containerSrc ? (
        <MenuAccordionSection
          title="Acts As"
          icon={<ActsAsMenuIcon />}
          {...sectionProps('m-acts-as')}
        >
          <ActsAsRows
            container={holdsAsContainer(containerSrc)}
            onSetContainer={props.onSetContainer}
          />
        </MenuAccordionSection>
      ) : null}
      {/* Rotation — snap angles for every boxed member. */}
      {turnable.length ? (
        <MenuAccordionSection
          title="Rotation"
          icon={<RotationMenuIcon />}
          {...sectionProps('m-rotation')}
        >
          <div className="grid grid-cols-4 gap-1 px-2 py-1.5">
            {ROTATION_ANGLES.map((deg) => (
              <SizeButton
                key={deg}
                active={rotationOf(turnable[0]!) % 360 === deg}
                onClick={() => props.onCommitRotation(deg)}
                onPointerEnter={onMouseHover(() => props.onPreviewRotation(deg))}
                onPointerLeave={onMouseHover(props.onPreviewStyleEnd)}
              >
                <span className="flex flex-col items-center gap-0.5">
                  <RotationGlyph deg={deg} />
                  <span className="text-[9px] leading-none tabular-nums">{deg}°</span>
                </span>
              </SizeButton>
            ))}
          </div>
        </MenuAccordionSection>
      ) : null}
    </>
  );
}
