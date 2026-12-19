'use client';

// The chips on a Bulk Create template's connected elements (docs/specs/007-editor/bulk-create.md "2. Fields"): the
// column's name in braces at each one's top-left corner, held at one size whatever the zoom, while the tool is open.
// Amber when the data read has no such column. Drawn for the eye only: the tool's list says the same.
import { bulkFieldsOf, isBoxed, type Element } from '@livedesign/design';
import { useCanvasZoom } from '@liveworkspace/workbench/components/canvas/CanvasZoomContext';
import { useOptionalEditorContext } from '@/app/design/[id]/EditorContext';
import { useBulkCreateOpen } from './bulk-create-open';
import { CHIP, CHIP_MISSING, CHIP_ON } from './bulk-styles';

// How far above its element's corner a chip sits, in screen px.
const LIFT = 4;

export function BulkFieldChips({
  elements,
  tabId,
}: {
  elements: readonly Element[];
  tabId: string;
}) {
  const open = useBulkCreateOpen();
  const editor = useOptionalEditorContext();
  const zoom = useCanvasZoom();
  const tab = editor?.activeTab;
  if (!open || !tab || open.tabId !== tabId || tab.id !== tabId) return null;
  const fields = bulkFieldsOf(tab, open.templateId);
  const ids = Object.keys(fields);
  if (ids.length === 0) return null;
  const byId = new Map(elements.map((el) => [el.id, el]));
  const scale = 1 / Math.max(zoom, 0.01);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0" data-bulk-chips="">
      {ids.map((id) => {
        const el = byId.get(id);
        if (!el || !isBoxed(el)) return null;
        const column = fields[id]!;
        const missing = open.columns !== null && !open.columns.includes(column);
        const focused = open.focusId === id;
        return (
          <div
            key={id}
            data-bulk-chip={id}
            className="absolute"
            style={{
              left: el.x,
              top: el.y,
              transform: `scale(${scale}) translateY(calc(-100% - ${LIFT}px))`,
              transformOrigin: 'top left',
            }}
          >
            <span
              className={`${CHIP} shadow-sm ${missing ? CHIP_MISSING : CHIP_ON} ${focused ? 'ring-2 ring-white dark:ring-slate-900' : ''}`}
            >
              {`{${column}}`}
            </span>
          </div>
        );
      })}
    </div>
  );
}
