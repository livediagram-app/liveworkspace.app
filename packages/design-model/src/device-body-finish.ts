// A body's two finishes and its shadow (livesites' docs/specs/004-interface-design/device-preview.md "The look"), apart
// from its drawing, which loads only once a device is shown. They follow the editor's theme, never the site's.

/** Silver on a light canvas, graphite on a dark one. */
export type BodyFinish = 'silver' | 'graphite';

export type BodyMetal = Readonly<Record<'edge' | 'highlight' | 'mid' | 'low' | 'line', string>>;

export const BODY_METALS: Readonly<Record<BodyFinish, BodyMetal>> = {
  silver: {
    edge: '#868d94',
    highlight: '#fbfcfd',
    mid: '#c3c8cd',
    low: '#a2a8ae',
    line: '#70777e',
  },
  graphite: {
    edge: '#0c0e11',
    highlight: '#9aa2ab',
    mid: '#4b5159',
    low: '#343a41',
    line: '#1b1f24',
  },
};

/** The body's shadow: one CSS `box-shadow` for a plain rounded box behind it, never an SVG filter. */
export const bodyShadow = (finish: BodyFinish): string =>
  finish === 'silver'
    ? '0 1px 3px rgba(15,23,42,.28), 0 18px 36px -10px rgba(15,23,42,.3), 0 50px 80px -24px rgba(15,23,42,.3)'
    : '0 1px 3px rgba(0,0,0,.55), 0 18px 36px -10px rgba(0,0,0,.6), 0 50px 80px -24px rgba(0,0,0,.6)';
