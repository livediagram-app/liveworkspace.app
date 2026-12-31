'use client';

import {
  ACCENT_EDGES,
  isAccentEdge,
  supportsAccentEdge,
  withAccentEdge,
  withAccentEdgeColor,
  type AccentEdge,
} from '@liveworkspace/element-model/accent-edge';
import type { ComponentType, ReactNode } from 'react';
import type { Element } from '@liveworkspace/element-model/element';
import { Glyph } from '@liveworkspace/ui';
import { SizeButton } from './palette-buttons';
import { BorderGrid } from './BorderGrid';
import { BorderColourIcon } from './context-menu-icons';
import { MenuActionButton } from '../primitives/PortalMenu';
import { onMouseHover } from '../primitives/hover-preview';
import type { ElementStyleOps } from '../../lib/element-style-ops';

const EDGE_LABEL: Record<AccentEdge | 'none', string> = {
  none: 'No Accent Edge',
  left: 'Left Accent Edge',
  top: 'Top Accent Edge',
  bottom: 'Bottom Accent Edge',
};

// A square outline with the chosen edge drawn thick; None is the plain outline.
function AccentEdgeIcon({ edge }: { edge: AccentEdge | null }) {
  return (
    <Glyph size={18} units={18}>
      <rect x="3" y="3" width="12" height="12" rx="2.5" />
      {edge === 'left' ? (
        <rect x="3" y="3" width="3" height="12" rx="1" fill="currentColor" />
      ) : null}
      {edge === 'top' ? (
        <rect x="3" y="3" width="12" height="3" rx="1" fill="currentColor" />
      ) : null}
      {edge === 'bottom' ? (
        <rect x="3" y="12" width="12" height="3" rx="1" fill="currentColor" />
      ) : null}
    </Glyph>
  );
}

type ColourRowProps = {
  label: string;
  icon?: ReactNode;
  value: string;
  open: boolean;
  onToggle: () => void;
  onChange: (color: string) => void;
  onPreview?: (color: string) => void;
  onCommit?: (color: string) => void;
  onPreviewEnd?: () => void;
};

// The Border category's Accent Edge row (docs/specs/008-canvas/accent-edge.md): None / Left / Top / Bottom, and
// once an edge is set, its colour. Writes go through the menu's generic style ops, so hover previews and one-step
// commits behave like every other Border tile. Renders nothing for an element that cannot carry an edge.
export function AccentEdgeRow<E extends Element, P extends object>({
  ColourRow,
  target,
  ops,
  borderColour,
  colourOpen,
  onToggleColour,
  colourPalette,
}: {
  // The product's colour row, over its own colours.
  ColourRow: ComponentType<ColourRowProps & P>;
  target: E;
  ops: Pick<ElementStyleOps<E>, 'preview' | 'end' | 'commit' | 'burst'>;
  // The colour the border is drawn in: what an edge with no colour of its own shows.
  borderColour: string;
  colourOpen: boolean;
  onToggleColour: () => void;
  colourPalette: P;
}) {
  if (!supportsAccentEdge(target) || target.type !== 'shape') return null;
  const edge = isAccentEdge(target.accentEdge) ? target.accentEdge : null;
  const options: (AccentEdge | null)[] = [null, ...ACCENT_EDGES];
  return (
    <div className="px-2 pb-1">
      <BorderGrid label="Accent Edge" cols={4}>
        {options.map((v) => (
          <SizeButton
            key={v ?? 'none'}
            active={edge === v}
            label={EDGE_LABEL[v ?? 'none']}
            onClick={() => ops.commit((el) => withAccentEdge(el, v), 'AccentEdge')}
            onPointerEnter={onMouseHover(() => ops.preview((el) => withAccentEdge(el, v)))}
            onPointerLeave={onMouseHover(ops.end)}
          >
            <AccentEdgeIcon edge={v} />
          </SizeButton>
        ))}
      </BorderGrid>
      {edge ? (
        <>
          <ColourRow
            label="Edge Colour"
            icon={<BorderColourIcon />}
            value={target.accentEdgeColor ?? borderColour}
            open={colourOpen}
            onToggle={onToggleColour}
            onChange={(c) => ops.burst('accentEdgeColor', (el) => withAccentEdgeColor(el, c))}
            onPreview={(c) => ops.preview((el) => withAccentEdgeColor(el, c))}
            onCommit={(c) => ops.commit((el) => withAccentEdgeColor(el, c), 'AccentEdge')}
            onPreviewEnd={ops.end}
            {...colourPalette}
          />
          {target.accentEdgeColor ? (
            <div className="pt-1">
              <MenuActionButton
                label="Match Border"
                onClick={() => ops.commit((el) => withAccentEdgeColor(el, null), 'AccentEdge')}
              />
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
