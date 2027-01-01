import { capBandBaselineY } from '@liveworkspace/icons';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  Avatar,
  Box,
  Connector,
  createPill,
  from,
  Glyph,
  LINK_PATHS,
  Panel,
  Pill,
  Pointer,
  Scene,
  Tab,
  TextBar,
} from './canvas-parts';

const markupOf = (art: ReactNode) => renderToStaticMarkup(<svg>{art}</svg>);

// The initials disc centres its letters' cap band, not a guessed offset (each product's
// docs/specs/004-interface-design/optical-alignment.md "SVG text centres on its cap band too").
describe('the canvas cards’ initials disc', () => {
  it('sets its baseline half a cap height below the disc’s centre', () => {
    const svg = renderToStaticMarkup(
      <svg>
        <Avatar cx={10} cy={20} r={5.5} color="#10b981" initials="TM" />
      </svg>,
    );
    expect(Number(/<text[^>]* y="([\d.]+)"/.exec(svg)![1])).toBeCloseTo(
      capBandBaselineY(20, 5.5 * 0.95),
      5,
    );
  });

  it('sets its baseline where a product says', () => {
    const svg = markupOf(
      <Avatar cx={10} cy={20} r={5} color="#10b981" initials="A" baselineY={(cy, r) => cy + r} />,
    );
    expect(svg).toContain('y="25"');
  });
});

describe('the canvas cards’ parts', () => {
  it('tints a pill by its tone, slate without one, and takes a product’s own', () => {
    expect(markupOf(<Pill x={0} y={0} w={20} label="New" />)).toContain('fill-slate-100');
    expect(markupOf(<Pill x={0} y={0} w={20} label="New" tone="solid" />)).toContain(
      'fill-sky-500',
    );
    const Own = createPill({ solid: { face: 'own-face', ink: 'own-ink' } });
    const own = markupOf(<Own x={0} y={0} w={20} label="New" tone="solid" />);
    expect(own).toMatch(/own-face.*own-ink/);
    expect(own).not.toContain('fill-sky-500');
  });

  it('labels a shape only when it has a label', () => {
    expect(markupOf(<Box x={0} y={0} label="Plan" />)).toContain('Plan');
    expect(markupOf(<Box x={0} y={0} />)).not.toContain('<text');
  });

  it('lifts a panel off the canvas unless it is sunk into another', () => {
    expect(markupOf(<Panel x={0} y={0} w={9} h={9} />)).toContain('drop-shadow');
    expect(markupOf(<Panel x={0} y={0} w={9} h={9} sunk />)).not.toContain('drop-shadow');
  });

  it('draws a connector with its head, a line of text, a glyph, a pointer and where a piece starts', () => {
    expect(markupOf(<Connector d="M0 0 h9" head="M7 -2 l2 2" />).match(/<path/g)).toHaveLength(2);
    expect(markupOf(<TextBar x={1} y={2} w={30} />)).toContain('fill-slate-200');
    expect(
      markupOf(
        <Glyph x={3} y={4}>
          {LINK_PATHS}
        </Glyph>,
      ),
    ).toContain('translate(3 4) scale(1)');
    expect(markupOf(<Pointer x={5} y={6} color="#ec4899" name="Jo" />)).toContain('translate(5 6)');
    expect(from(2, 3)).toEqual({ '--x0': '2px', '--y0': '3px', '--d': '0s' });
    expect(markupOf(<Tab x={0} w={40} name="Plan" color="#10b981" />)).toContain('y="82.6"');
    expect(renderToStaticMarkup(<Scene>art</Scene>)).toContain('viewBox="0 0 300 96"');
  });
});
