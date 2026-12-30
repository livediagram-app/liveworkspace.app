// The search panel that doubles as a command palette, drawn in the editor's floating chrome.

import {
  Caret,
  HAIRLINE,
  PANEL,
  SHADOW,
  Scene,
  TEXT_BODY,
  TEXT_MUTED,
  TEXT_STRONG,
} from '@liveworkspace/marketing-site/components/feature-art/canvas-marks';
import { Frame, MONO } from '@liveworkspace/marketing-site/components/feature-art/shared';

// The search panel: "phone" typed after ⌘K, one hit in each of its groups in their order (Sites, Actions, Help;
// packages/workbench/src/lib/editor-search/build-search-results.ts): a site, Show Phone highlighted to run on Enter
// (the command palette's breakpoint switch, apps/live/lib/editor-commands-site.ts), and the breakpoints article. A
// site has one tab, so no Tabs group.
export function SearchPaletteArt() {
  const rows = [
    { group: 'Sites', label: 'Phone Repair Co', hint: '' },
    { group: 'Actions', label: 'Show Phone', hint: '↵', active: true },
    { group: 'Help', label: 'Breakpoints and Overrides', hint: '' },
  ];
  return (
    <Frame canvas>
      <Scene>
        <g className={SHADOW}>
          <rect className={PANEL} x="54" y="6" width="192" height="86" rx="6" strokeWidth="0.8" />
        </g>
        {/* The search box. */}
        <circle className="stroke-slate-400" cx="66" cy="18" r="3.2" fill="none" strokeWidth="1" />
        <path className="stroke-slate-400" d="M68.4 20.4 l2.4 2.4" strokeWidth="1" />
        <text className={TEXT_STRONG} x="76" y="20.4" fontSize="7">
          phone
        </text>
        <Caret x={97} y={13} h={9} />
        <rect
          className="fill-slate-100 dark:fill-slate-800"
          x="216"
          y="12"
          width="22"
          height="11"
          rx="2.5"
        />
        <text
          className={TEXT_BODY}
          x="227"
          y="19.6"
          fontSize="5.4"
          fontFamily={MONO}
          textAnchor="middle"
        >
          ⌘K
        </text>
        <line className={HAIRLINE} x1="54" x2="246" y1="28" y2="28" strokeWidth="0.8" />
        {rows.map((r, i) => {
          const y = 40 + i * 16;
          return (
            <g key={r.label}>
              {r.group ? (
                <text
                  className={TEXT_MUTED}
                  x="62"
                  y={y - 1}
                  fontSize="4.4"
                  fontWeight="700"
                  letterSpacing="0.3"
                >
                  {r.group.toUpperCase()}
                </text>
              ) : null}
              {r.active ? (
                <rect
                  className="fa-d-ring fill-brand-500/15 dark:fill-brand-400/20"
                  x="96"
                  y={y - 7.5}
                  width="146"
                  height="12"
                  rx="3"
                />
              ) : null}
              <text className={TEXT_STRONG} x="102" y={y} fontSize="6.2">
                {r.label}
              </text>
              {r.hint ? (
                <text className={TEXT_MUTED} x="236" y={y} fontSize="5" textAnchor="end">
                  {r.hint}
                </text>
              ) : null}
            </g>
          );
        })}
      </Scene>
    </Frame>
  );
}
