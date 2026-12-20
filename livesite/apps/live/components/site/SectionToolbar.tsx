'use client';
// The selected section's toolbar (docs/specs/004-interface-design/site-editor.md "Sections"): Move Up, Move Down,
// Duplicate, Swap Layout, Save as Component and Delete, over the section's top-right corner in the frame it was picked
// in, drawn at screen size whatever the zoom. A site's header and footer offer Swap Layout alone: there is one of each.
// A connected section offers Edit in its app, Refresh, Change Source and Disconnect in place of Swap Layout and Save
// as Component (docs/specs/050-connected-content/connected-content.md "On the canvas").
import { useLayoutEffect, useRef } from 'react';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideCopy,
  lucideExternalLink,
  lucideLayoutTemplate,
  lucidePuzzle,
  lucideRefreshCw,
  lucideReplace,
  lucideTrash2,
  lucideUnlink,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesite/ui';
import {
  TOOLBAR_CARD,
  TOOLBAR_DIVIDER,
} from '@liveworkspace/workbench/components/chrome/toolbar-surface';
import {
  CONNECTED_KINDS,
  isChromeSlot,
  isConnectedKind,
  sectionsOf,
  type Breakpoint,
} from '@livesite/design/site';
import { useConnectedActions } from './connected/useConnectedActions';
import { kindLabel, sectionVariant } from '@livesite/templates/site';
import { useSite } from './useSite';
import { ToolButton } from './site-ui';
import { useSectionActions } from './useSectionActions';
import { useSiteEditor } from './site-editor-store';

const Up = lucideGlyph(lucideArrowUp, 16);
const Down = lucideGlyph(lucideArrowDown, 16);
const Dup = lucideGlyph(lucideCopy, 16);
const Swap = lucideGlyph(lucideLayoutTemplate, 16);
const Save = lucideGlyph(lucidePuzzle, 16);
const Bin = lucideGlyph(lucideTrash2, 16);
const Open = lucideGlyph(lucideExternalLink, 16);
const Refresh = lucideGlyph(lucideRefreshCw, 16);
const Change = lucideGlyph(lucideReplace, 16);
const Unlink = lucideGlyph(lucideUnlink, 16);

export function SectionToolbar({
  sectionId,
  pageId,
  zoom,
  frame,
}: {
  sectionId: string;
  pageId: string;
  zoom: number;
  frame: Breakpoint;
}) {
  const { site } = useSite();
  const actions = useSectionActions();
  const editing = useSiteEditor((s) => s.editing);
  const section = site?.sections.find((s) => s.id === sectionId);
  const connected = useConnectedActions(section);
  // Read after the frame has drawn this render's sections (its layout effect runs first: it is the earlier sibling).
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (box.current) box.current.style.top = `${topOf(frame, sectionId, pageId)}px`;
  });
  if (!site || editing || !section) return null;
  const app = isConnectedKind(section.kind) ? CONNECTED_KINDS[section.kind] : null;
  const chrome = isChromeSlot(section.pageId);
  const siblings = chrome ? [] : sectionsOf(site, section.pageId);
  const at = siblings.indexOf(section);
  const variant = sectionVariant(section.variant);
  return (
    <div
      ref={box}
      className="absolute right-0 z-10 origin-bottom-right"
      style={{ transform: `translateY(-100%) scale(${1 / zoom})` }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="mb-1.5 flex items-center gap-2">
        {/* The Phone frame is narrower than the name and the toolbar together: the toolbar alone there. */}
        {frame === 'phone' ? null : (
          <span className="rounded-md bg-cyan-700 px-2 py-1 text-xs font-semibold text-white shadow-sm">
            {kindLabel(section.kind)}
            {variant ? <span className="font-normal opacity-80"> · {variant.label}</span> : null}
          </span>
        )}
        <div role="toolbar" aria-label="Section" className={TOOLBAR_CARD}>
          {chrome ? null : (
            <>
              <ToolButton
                label="Move Up"
                description="Move the section above the one before it."
                icon={<Up />}
                disabled={at <= 0}
                onClick={() => actions.move(sectionId, -1)}
              />
              <ToolButton
                label="Move Down"
                description="Move the section below the one after it."
                icon={<Down />}
                disabled={at < 0 || at >= siblings.length - 1}
                onClick={() => actions.move(sectionId, 1)}
              />
              <ToolButton
                label="Duplicate"
                description="Add a copy of the section after it."
                icon={<Dup />}
                onClick={() => actions.duplicate(sectionId)}
              />
            </>
          )}
          {app && connected ? (
            <>
              {connected.href ? (
                <ToolButton
                  label={`Edit in ${app}`}
                  description={`Open the source in ${app}, in a new tab. The section shows each change.`}
                  icon={<Open />}
                  onClick={() => window.open(connected.href!, '_blank', 'noopener,noreferrer')}
                />
              ) : null}
              {section.source ? (
                <ToolButton
                  label="Refresh"
                  description="Read the source again now."
                  icon={<Refresh />}
                  onClick={connected.refresh}
                />
              ) : null}
              <ToolButton
                label={section.source ? 'Change Source' : 'Connect Content'}
                description="Choose what this section shows, and how."
                icon={<Change />}
                onClick={connected.change}
              />
              {section.source ? (
                <ToolButton
                  label="Disconnect"
                  description="Take the link off. The section stays, showing nothing until it is connected again."
                  icon={<Unlink />}
                  onClick={connected.disconnect}
                />
              ) : null}
            </>
          ) : (
            <ToolButton
              label="Swap Layout"
              description="Lay the section out as the next design of its kind, keeping its words and pictures."
              icon={<Swap />}
              onClick={() => actions.swap(sectionId)}
            />
          )}
          {chrome ? null : (
            <>
              {app ? null : (
                <ToolButton
                  label="Save as Component"
                  description="Keep the section to use again on other pages. Changing one changes every copy."
                  icon={<Save />}
                  pressed={!!section.componentId}
                  onClick={() => actions.saveAsComponent(sectionId)}
                />
              )}
              <span className={TOOLBAR_DIVIDER} aria-hidden />
              <ToolButton
                label="Delete"
                description="Take the section off the page."
                icon={<Bin />}
                onClick={() => actions.remove(sectionId)}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** The section's top in its frame, read from the frame's own drawing (its height is the page's). */
function topOf(frame: Breakpoint, sectionId: string, pageId: string): number {
  if (typeof document === 'undefined') return 0;
  const host = document.querySelector<HTMLElement>(
    `[data-site-page="${CSS.escape(pageId)}"] [data-site-frame="${frame}"]`,
  );
  const el = host?.shadowRoot?.querySelector<HTMLElement>(
    `[data-section="${CSS.escape(sectionId)}"]`,
  );
  return el ? el.offsetTop : 0;
}
