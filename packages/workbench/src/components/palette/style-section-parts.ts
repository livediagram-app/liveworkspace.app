import type { ComponentType, ReactNode } from 'react';
import type { CanvasSurface } from '@liveworkspace/element-model/colour-math';
import type { BoxedElement, Element } from '@liveworkspace/element-model/element';
import type { Finish } from '@liveworkspace/element-model/finish';
import type { ElementShadow } from '@liveworkspace/element-model/shadow';
import type {
  BorderRadius,
  BorderStroke,
  BorderStyle,
} from '@liveworkspace/model-core/border-style';
import type { AccentEdgeRow } from './AccentEdgeRow';
import type { useContextMenuScaffold } from './useContextMenuScaffold';

// What the element menu's colour, border and look sections take from an editor: its own rows and rules (made once, at
// module scope) and its menu's handlers. Shared by the single-element menu (ElementColourBorderSections) and the
// menu for several (MultiStyleSections).

export type Scaffold = ReturnType<typeof useContextMenuScaffold>;
type Section = { open: boolean; onToggle: () => void; flush?: boolean };

type StyleOps = Parameters<typeof AccentEdgeRow<Element, object>>[0]['ops'];
/** The menu's writes, over the shared elements: each passes an element of the editor's own through. */
export const styleOps = (props: { elementStyle: object }) => props.elementStyle as StyleOps;

/** The menu handlers these sections call: a part of every editor's EditorContextMenuProps. `P` is its colour rows'
 *  palette. */
export type StyleSectionHandlers<P> = {
  colourPalette: P;
  /** The menu's writes of a control's own field onto the selection (lib/element-style-ops), over its own elements. */
  elementStyle: Record<keyof StyleOps, (...args: never[]) => void>;
  onResetColors: () => void;
  onCommitBorderStroke: (value: BorderStroke) => void;
  onPreviewBorderStroke: (value: BorderStroke) => void;
  onCommitBorderStyle: (value: BorderStyle) => void;
  onPreviewBorderStyle: (value: BorderStyle) => void;
  onCommitBorderRadius: (value: BorderRadius) => void;
  onPreviewBorderRadius: (value: BorderRadius) => void;
  onSetShadow: (shadow: ElementShadow | null) => void;
  onCommitShadow: (shadow: ElementShadow | null) => void;
  onPreviewShadow: (shadow: ElementShadow | null) => void;
  onCommitFinish: (finish: Finish | null) => void;
  onPreviewFinish: (finish: Finish | null) => void;
  onPreviewStyleEnd: () => void;
};

/** `P` is the colour rows' palette, `C` what the Text row's readability hint is worked out from. */
export type StyleSectionParts<P, C> = {
  ColourRow: ComponentType<
    {
      label: string;
      icon?: ReactNode;
      value: string;
      open: boolean;
      onToggle: () => void;
      onChange: (color: string) => void;
      onPreview?: (color: string) => void;
      onCommit?: (color: string) => void;
      onPreviewEnd?: () => void;
      ink?: string;
      tone?: 'soft';
      contrast?: C;
    } & P
  >;
  BorderControls: ComponentType<{
    strokeWidth: BorderStroke;
    strokeStyle: BorderStyle;
    radius: BorderRadius | null;
    onCommitBorderStroke: (value: BorderStroke) => void;
    onPreviewBorderStroke: (value: BorderStroke) => void;
    onCommitBorderStyle: (value: BorderStyle) => void;
    onPreviewBorderStyle: (value: BorderStyle) => void;
    onCommitBorderRadius: (value: BorderRadius) => void;
    onPreviewBorderRadius: (value: BorderRadius) => void;
    onPreviewStyleEnd: () => void;
  }>;
  /** The Finish rows, in the editor's words (Follow Tab, or Follow Page). */
  FinishSection: ComponentType<{
    finish: Finish | undefined;
    section: Section;
    onCommit: (finish: Finish | null) => void;
    onPreview: (finish: Finish | null) => void;
    onPreviewEnd: () => void;
  }>;
  /** The paper the canvas is, for the ink of an element that carries no colour of its own. */
  useSurface: () => CanvasSurface;
  /** Whether the text of some elements reads where each sits, worked out only while `open`; useNoTextContrast where
   *  the editor gives no hint. Takes the same array for as long as the elements are the same. */
  useTextContrast: (elements: readonly never[], open: boolean) => C | undefined;
  /** Which elements take a shadow (a text's letters too, in some editors). */
  supportsShadow: (element: never) => boolean;
  /** The colours an element with none of its own is drawn in. */
  defaultFillColor: (element: never, surface?: CanvasSurface) => string;
  defaultStrokeColor: (element: never, surface?: CanvasSurface) => string;
  defaultTextColor: (element: never, surface?: CanvasSurface) => string;
};
/** An editor that says nothing of whether a text's colour reads. */
export const useNoTextContrast = (): undefined => undefined;

/** The editor's rules, read over the shared elements: each takes any element its own menu hands these sections. */
export const styleRules = <P, C>(parts: StyleSectionParts<P, C>) =>
  parts as unknown as {
    supportsShadow: (element: Element) => boolean;
    useTextContrast: (elements: readonly Element[], open: boolean) => C | undefined;
    defaultFillColor: (element: BoxedElement, surface?: CanvasSurface) => string;
    defaultStrokeColor: (element: BoxedElement, surface?: CanvasSurface) => string;
    defaultTextColor: (element: BoxedElement, surface?: CanvasSurface) => string;
  };
