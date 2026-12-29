import type { ReactElement, ReactNode } from 'react';
import type { TemplateKind } from '@livesites/templates';
import { pv } from '@liveworkspace/template-previews/motion';

// Group 26: the wireframes on wireframe pages (docs/specs/007-editor/wireframe-pages.md "Templates"):
// the four blank pages, each its device with an empty screen and the "+" that starts it, and the Product Site,
// two browser windows holding pages. Hover story: the screens' primary buttons light up in turn.
// Static SVG preview tiles, one branch per TemplateKind; TemplatePreview chains the groups with ??.

import { BAR, Browser, INK, Laptop, PIC, Phone, SKY, Tablet, type Box } from './wireframe-devices';

// The "+" that starts a blank, as on the other blanks, a ring pulsing round it on hover.
function Plus({ cx, cy }: { cx: number; cy: number }) {
  return (
    <>
      <circle
        className="pv-pulse"
        cx={cx}
        cy={cy}
        r="4.5"
        fill="none"
        stroke={SKY}
        strokeWidth="0.6"
        strokeDasharray="1.4 1"
        style={pv({ '--pv-at': '400ms' })}
      />
      <circle cx={cx} cy={cy} r="2" fill={SKY} />
      <path
        d={`M${cx} ${cy - 1.1} V${cy + 1.1} M${cx - 1.1} ${cy} H${cx + 1.1}`}
        stroke="white"
        strokeWidth="0.6"
      />
    </>
  );
}

// A screen's content, small: a title bar, a picture, two lines and a button that lights on hover.
function Screen({ x, y, w, h, at }: Box & { at: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w * 0.6} height="1.4" rx="0.7" fill={INK} />
      <rect x={x} y={y + 3} width={w} height={h * 0.38} rx="0.8" fill={PIC} />
      <rect x={x} y={y + 4 + h * 0.38} width={w * 0.9} height="1" rx="0.5" fill={BAR} />
      <rect x={x} y={y + 6 + h * 0.38} width={w * 0.6} height="1" rx="0.5" fill={BAR} />
      <rect
        className="pv-pulse"
        x={x}
        y={y + h - 3}
        width={w}
        height="2.6"
        rx="1"
        fill={INK}
        style={pv({ '--pv-at': `${at}ms` })}
      />
    </g>
  );
}

const svg = (children: ReactNode) => (
  <svg width="80" height="50" viewBox="0 0 80 50" aria-hidden>
    {children}
  </svg>
);

export function templatePreviewGroup26(kind: TemplateKind): ReactElement | null {
  switch (kind) {
    case 'blank-wireframe-phone':
      return svg(
        <Phone x={30} y={3} w={20} h={44}>
          <Plus cx={40} cy={25} />
        </Phone>,
      );
    case 'blank-wireframe-tablet':
      return svg(
        <Tablet x={24} y={4} w={32} h={42}>
          <Plus cx={40} cy={25} />
        </Tablet>,
      );
    case 'blank-wireframe-browser':
      return svg(
        <Browser x={12} y={7} w={56} h={36}>
          <Plus cx={40} cy={27} />
        </Browser>,
      );
    case 'blank-wireframe-laptop':
      return svg(
        <Laptop x={12} y={8} w={56} h={34}>
          <Plus cx={40} cy={24} />
        </Laptop>,
      );
    case 'wireframe-website':
      return svg(
        <>
          {[0, 1].map((i) => (
            <Browser key={i} x={4 + i * 37} y={11} w={35} h={28}>
              <Screen x={7 + i * 37} y={17} w={29} h={20} at={200 + i * 400} />
            </Browser>
          ))}
        </>,
      );
    default:
      return null;
  }
}
