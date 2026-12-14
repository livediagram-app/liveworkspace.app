import type { ReactElement } from 'react';
import type { TemplateKind } from '@liveknowledge/templates';
import { pv } from '@liveworkspace/template-previews/motion';

// Group 20: the blanks (docs/specs/007-editor/start-diagramming.md "Groups"): Blank Tab and Blank Knowledgebase, one
// empty A4 page with a dashed edge, faint writing and a brand "+". Hover story: the writing lights up.
// Static SVG preview tiles, one branch per TemplateKind; TemplatePreview chains the groups with ??.

const EDGE = 'rgb(148 163 184)';
const LINE = 'rgb(203 213 225)';

// The empty page: white paper with a dashed edge.
function Page(p: { x: number; y: number; width: number; height: number }) {
  return (
    <rect {...p} rx="2" fill="white" stroke={EDGE} strokeWidth="0.8" strokeDasharray="2 1.4" />
  );
}

// The "+" that starts it.
function Plus({ cx, cy }: { cx: number; cy: number }) {
  return (
    <>
      <circle cx={cx} cy={cy} r="2" style={{ fill: 'var(--color-brand-500)' }} />
      <path
        d={`M${cx} ${cy - 1.1} V${cy + 1.1} M${cx - 1.1} ${cy} H${cx + 1.1}`}
        stroke="white"
        strokeWidth="0.6"
      />
    </>
  );
}

export function templatePreviewGroup20(kind: TemplateKind): ReactElement | null {
  switch (kind) {
    // Blank Knowledgebase (`blank`, docs/specs/030-knowledgebase/describe-to-set-up.md "The start screen") opens on
    // the same empty page of writing.
    case 'blank':
    case 'blank-article':
      // One empty A4 page of writing: a title, then lines of text. Hover story: the writing lights up.
      return (
        <svg width="80" height="50" viewBox="0 0 80 50" aria-hidden>
          <Page x={25} y={3} width={30} height={44} />
          <g className="pv-pulse" style={pv({ '--pv-at': '500ms' })}>
            <rect x="29" y="8" width="15" height="2.6" rx="0.8" fill={EDGE} />
            {[14, 17, 20, 23, 26, 29].map((y, i) => (
              <rect
                key={y}
                x="29"
                y={y}
                width={i === 2 ? 17 : i === 5 ? 12 : 22}
                height="1.3"
                rx="0.6"
                fill={LINE}
              />
            ))}
          </g>
          <Plus cx={40} cy={40.5} />
        </svg>
      );
    default:
      return null;
  }
}
