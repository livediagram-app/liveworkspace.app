import { describe, expect, it } from 'vitest';
import { layOut } from './testing';

// The picture's layout (docs/specs/030-site/site-picture.md "How it draws"): each box where a browser puts it. The
// numbers are Chromium's for the same markup.
const div = (id: string, inner = '', cls = '') =>
  `<div id="${id}"${cls ? ` class="${cls}"` : ''}>${inner}</div>`;

describe('blocks', () => {
  it('stack with their touching margins merged, held to a width and centred by auto margins', () => {
    const { at } = layOut(
      div('a') + div('b') + div('c'),
      '#a{height:20px;margin-bottom:30px}#b{height:20px;margin-top:10px;max-width:100px;margin-inline:auto}#c{height:10px;width:50%}',
    );
    expect(at).toEqual({ a: [0, 0, 400, 20], b: [150, 50, 100, 20], c: [0, 70, 200, 10] });
  });

  it('keep a ratio, fill what positions them, and sit over the box that holds them', () => {
    const { at } = layOut(
      div('host', div('fill') + div('corner') + div('pic')),
      '#host{position:relative;padding:20px}#fill{position:absolute;inset:0}#corner{position:absolute;right:5px;bottom:6px;width:30px;height:10px}#pic{aspect-ratio:2/1}',
    );
    expect(at.host).toEqual([0, 0, 400, 220]);
    expect(at.fill).toEqual([0, 0, 400, 220]);
    expect(at.corner).toEqual([365, 204, 30, 10]);
    expect(at.pic).toEqual([20, 20, 360, 180]);
  });
});

describe('flex', () => {
  it('shares what is left by grow, takes back by shrink, never under an item’s padding', () => {
    const css = '#r{display:flex;gap:20px}#a,#b{height:10px}';
    expect(
      layOut(div('r', div('a') + div('b')), `${css}#a{flex:1 1 0}#b{flex:3 1 0}`).at,
    ).toMatchObject({
      a: [0, 0, 95, 10],
      b: [115, 0, 285, 10],
    });
    const shrunk = layOut(div('r', div('a') + div('b')), `${css}#a{width:300px}#b{width:300px}`).at;
    expect([shrunk.a![2], shrunk.b![2]]).toEqual([190, 190]);
    const padded = layOut(
      div('r', div('a') + div('b')),
      `${css}#a{flex:1 1 0;padding:0 50px}#b{flex:1 1 0}`,
    ).at;
    expect([padded.a![2], padded.b![2]]).toEqual([240, 140]);
  });

  it('wraps, justifies, aligns and stretches', () => {
    const { at } = layOut(
      div('r', div('a') + div('b') + div('c')),
      '#r{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between}#a{width:150px;height:40px}#b{width:150px}#c{width:200px;height:20px;align-self:center}',
    );
    expect(at).toMatchObject({ a: [0, 0, 150, 40], b: [250, 0, 150, 40], c: [0, 50, 200, 20] });
  });

  it('lays a column out, its last pushed to the foot by an auto margin', () => {
    const { at } = layOut(
      div('r', div('a') + div('b')),
      '#r{display:flex;flex-direction:column;align-items:center;min-height:200px}#a{width:100px;height:20px}#b{width:60px;height:20px;margin-top:auto}',
    );
    expect(at).toMatchObject({ a: [150, 0, 100, 20], b: [170, 180, 60, 20] });
  });

  it('reverses a row', () => {
    const { at } = layOut(
      div('r', div('a') + div('b')),
      '#r{display:flex;flex-direction:row-reverse}#a,#b{width:50px;height:10px}',
    );
    expect([at.a![0], at.b![0]]).toEqual([350, 300]);
  });
});

describe('grid', () => {
  it('places items in fr, fixed and auto-fit columns, each row as tall as its tallest', () => {
    const { at } = layOut(
      div('g', div('a') + div('b') + div('c')),
      '#g{display:grid;grid-template-columns:100px minmax(0,1fr);gap:20px}#a{height:30px}#c{height:10px}',
    );
    expect(at).toMatchObject({ a: [0, 0, 100, 30], b: [120, 0, 280, 30], c: [0, 50, 100, 10] });
    const fit = layOut(
      div('g', div('a') + div('b')),
      '#g{display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:20px}',
    ).at;
    expect([fit.a![2], fit.b![0]]).toEqual([190, 210]);
  });

  it('spans columns and rows, filling the gaps when it is dense', () => {
    const { at } = layOut(
      div('g', div('a') + div('b') + div('c')),
      '#g{display:grid;grid-template-columns:repeat(3,1fr);grid-auto-flow:dense}#a{grid-column:span 2;grid-row:span 2}#b,#c{height:50px}',
      300,
    );
    expect(at).toMatchObject({ a: [0, 0, 200, 100], b: [200, 0, 100, 50], c: [200, 50, 100, 50] });
  });
});

describe('words', () => {
  it('break at spaces and after a hyphen, and between letters only in a column too narrow for one', () => {
    const p = '<p id="p">One well-known sentence</p>';
    expect(layOut(p, 'p{margin:0}', 80).lines.p).toEqual(['One well-', 'known', 'sentence']);
    expect(layOut('<p id="p">Sentence</p>', 'p{margin:0}', 40).lines.p!.join('')).toBe('Sentence');
    expect(layOut('<p id="p">Sentence</p>', 'p{margin:0}', 40).lines.p!.length).toBeGreaterThan(1);
  });

  it('balance in a heading, and keep a written line break', () => {
    const { lines } = layOut(
      '<h2 id="h">Slow bread, shaped by hand today</h2><p id="q">One\nTwo</p>',
      '#h{text-wrap:balance}#q{white-space:pre-line}',
      230,
    );
    expect(lines.h).toEqual(['Slow bread, shaped', 'by hand today']);
    expect(lines.q).toEqual(['One', 'Two']);
  });

  it('end in an ellipsis where the style cuts them', () => {
    const { lines } = layOut(
      '<p id="p">A long line of words that goes on and on</p>',
      '#p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      120,
    );
    expect(lines.p![0]).toMatch(/^A long .*…$/);
  });
});

it('lays a table’s columns out by what they hold, each cell as tall as its row', () => {
  const { at } = layOut(
    '<table id="t"><tr><td id="a">Hi</td><td id="b">A much longer cell of words</td></tr></table>',
    'table{width:100%}td{padding:0}',
    200,
  );
  expect(at.a![3]).toBe(at.b![3]);
  expect(at.b![2]).toBeGreaterThan(at.a![2] * 3);
});

it('shows a closed details’ summary alone, unless the stylesheet opens it', () => {
  const html = '<details><summary id="s">Pages</summary><p id="p">Inside</p></details>';
  expect(layOut(html, '').at.p).toBeUndefined();
  expect(layOut(html, 'details::details-content{content-visibility:visible}').at.p).toBeDefined();
});
