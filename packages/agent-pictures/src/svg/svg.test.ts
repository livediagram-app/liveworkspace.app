import { describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import { drawSvg as draw, SvgRefusal, type SvgTools } from './index';
import { nodeRenderer, wasmPeakBytes } from '../testing/node-tools';
import { colourOf, fixture, pixelAt, pixelsOf, quartersOf } from '../testing/pictures';

// An SVG an assistant uploads, drawn as a PNG (liveworkspace/docs/specs/021-mcp/mcp.md "An SVG logo"), by the real
// renderer: what it was handed is kept, so a test sees what reached it.

const reached: string[] = [];
const tools: SvgTools = {
  renderPng: (svg, fonts) => {
    reached.push(svg);
    return nodeRenderer.renderPng(svg, 1, undefined, fonts);
  },
  drawnBox: (svg, fonts) => {
    reached.push(svg);
    return nodeRenderer.drawnBox(svg, fonts);
  },
};
const bytesOf = (svg: string) => new TextEncoder().encode(svg);
const drawSvg = async (svg: string, size?: number, more: Partial<SvgTools> = {}) => {
  reached.length = 0;
  const drawn = await draw(bytesOf(svg), { ...tools, ...more }, size);
  return { ...drawn, sent: reached.at(-1)! };
};
const refusal = async (svg: string | Uint8Array, size?: number): Promise<SvgRefusal> => {
  reached.length = 0;
  const got = await draw(typeof svg === 'string' ? bytesOf(svg) : svg, tools, size).catch(
    (err: unknown) => err,
  );
  expect(got).toBeInstanceOf(SvgRefusal);
  return got as SvgRefusal;
};

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const svg = (inside: string, root = 'viewBox="0 0 100 100"') =>
  `<svg ${NS} ${root}>${inside}</svg>`;
const BLOCKS =
  '<rect width="50" height="50" fill="#e11"/><rect x="50" width="50" height="50" fill="#1a4"/>' +
  '<rect y="50" width="50" height="50" fill="#14e"/>';
const RED = '<rect width="100" height="100" fill="#e11"/>';

describe('the picture', () => {
  it('is a PNG of 1024 pixels on its longest side, see-through where the drawing is', async () => {
    const drawn = await drawSvg(svg(BLOCKS));
    expect([drawn.width, drawn.height]).toEqual([1024, 1024]);
    expect(quartersOf(await pixelsOf(drawn.png))).toEqual(['red', 'green', 'blue', 'clear']);
    expect(drawn.notes).toEqual(['Drawn from the SVG as a PNG of 1024 x 1024 pixels.']);
  });

  it('is the size asked for, and its own shape', async () => {
    expect(await drawSvg(svg(RED, 'viewBox="0 0 100 25"'), 64)).toMatchObject({
      width: 64,
      height: 16,
    });
    expect(await drawSvg(svg(RED, 'width="2in" height="1in"'), 100)).toMatchObject({
      width: 100,
      height: 50,
    });
    // One side and a view: the other follows. A percentage is no size.
    expect(await drawSvg(svg(RED, 'width="10" viewBox="0 0 20 40"'), 80)).toMatchObject({
      width: 40,
      height: 80,
    });
    expect(await drawSvg(svg(RED, 'height="10" viewBox="0 0 20 40"'), 80)).toMatchObject({
      width: 40,
      height: 80,
    });
    expect(
      await drawSvg(svg(RED, 'width="100%" height="100%" viewBox="0 0 20 40"'), 80),
    ).toMatchObject({ width: 40, height: 80 });
  });

  it('takes its size from what it draws when it states none', async () => {
    const drawn = await drawSvg(
      svg('<rect x="500" y="-20" width="80" height="40" fill="#e11"/>', ''),
      80,
    );
    expect([drawn.width, drawn.height]).toEqual([80, 40]);
    expect(quartersOf(await pixelsOf(drawn.png))).toEqual(['red', 'red', 'red', 'red']);
  });

  it('is stretched, cut or set to a side as its preserveAspectRatio says', async () => {
    const at = async (aspect: string) => {
      const { png } = await drawSvg(
        svg(
          BLOCKS,
          `width="200" height="100" viewBox="0 0 100 100" preserveAspectRatio="${aspect}"`,
        ),
        200,
      );
      return colourOf(pixelAt(await pixelsOf(png), 10, 20));
    };
    expect(await at('none')).toBe('red');
    expect(await at('xMidYMid slice')).toBe('red');
    expect(await at('xMinYMin')).toBe('red');
    expect(await at('xMaxYMax')).toBe('clear');
    expect(await at('xMidYMid')).toBe('clear');
  });

  it('draws gradients, masks, clips, copies, markers, dashes, filters and pictures inside it', async () => {
    const png = btoa(String.fromCharCode(...fixture('clear.png')));
    const drawn = await drawSvg(
      svg(
        `<defs><linearGradient id="g"><stop stop-color="#e11"/><stop offset="1" stop-color="#c22"/></linearGradient>` +
          `<mask id="m"><rect width="50" height="50" fill="#fff"/></mask>` +
          `<clipPath id="c"><rect x="50" width="50" height="50"/></clipPath>` +
          `<filter id="f"><feOffset dx="0"/><feGaussianBlur stdDeviation=".5"/></filter>` +
          `<pattern id="p" width=".5" height=".5"><rect width="50" height="50" fill="#14e"/></pattern>` +
          `<marker id="k" markerWidth="4" markerHeight="4"><path d="M0 0h4v4z"/></marker><g id="u"><rect y="50" width="50" height="50" fill="url(#p)"/></g></defs>` +
          `<rect width="100" height="100" fill="url(#g)" mask="url(#m)"/>` +
          `<g clip-path="url('#c')"><rect width="100" height="100" fill="#1a4"/></g><use href="#u" filter="url(#f)"/>` +
          `<path d="M55 95H95" stroke="#111" stroke-dasharray="4 2" marker-end="url(#k)"/>` +
          `<image x="80" y="80" width="10" height="10" href="data:image/png;base64,${png}"/>`,
      ),
      200,
    );
    const pixels = await pixelsOf(drawn.png);
    expect(quartersOf(pixels)).toEqual(['red', 'green', 'blue', 'clear']);
    expect(colourOf(pixelAt(pixels, 162, 162))).toBe('red');
    expect(drawn.notes).toHaveLength(1);
  });

  it('draws every shape, each off its picture kept from the renderer by where it lies', async () => {
    const shapes = [
      '<circle cx="50" cy="50" r="40"/>',
      '<ellipse cx="50" cy="50" rx="40"/>',
      '<ellipse cx="50" cy="50" ry="40"/>',
      '<polygon points="10,10 90,10 90,90 10,90"/>',
      '<polyline points="10 10 90 10 90 90 10 90"/>',
      '<line x1="10" y1="50" x2="90" y2="50" stroke="#e11" stroke-width="80"/>',
      '<path d="M10 10H90V90H10z"/>',
      '<path d="m10 10 h80 v80 h-80 z"/>',
      '<path d="M10 50C10 0 90 0 90 50S10 100 10 50"/>',
      '<path d="M10 50Q50-20 90 50T10 50"/>',
      '<path d="M10 50a40 40 0 1180 0 40 40 0 11-80 0"/>',
      '<rect x="10%" y="10%" width="80%" height="80%"/>',
      '<svg x="10" y="10" width="80" height="80" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>',
    ];
    for (const shape of shapes) {
      const painted = `<g fill="#e11">${shape}</g>`;
      const { png } = await drawSvg(svg(painted), 64);
      expect(colourOf(pixelAt(await pixelsOf(png), 32, 32)), shape).toBe('red');
      const gone = `<g opacity=".5" transform="translate(-300)">${painted}</g>`;
      if (!/%|<svg/.test(shape))
        expect((await drawSvg(svg(RED + gone), 64)).sent, shape).toContain('<defs><g opacity');
    }
  });

  it('places what is turned, skewed or scaled where it is drawn', async () => {
    const at = async (transform: string) => {
      const { png } = await drawSvg(
        svg(
          `<g opacity=".99"><rect width="20" height="20" fill="#e11" transform="${transform}"/></g><rect x="99" y="99" width="1" height="1"/>`,
        ),
        100,
      );
      return colourOf(pixelAt(await pixelsOf(png), 50, 50));
    };
    for (const transform of [
      'translate(40 40)',
      'translate(40px, 40px)',
      'matrix(1 0 0 1 40 40)',
      'scale(3) translate(10 10)',
      'rotate(180 30 30)',
      'translate(40 40) skewX(5) skewY(5)',
      'translate(60 40) rotate(90deg)',
    ])
      expect(await at(transform), transform).toBe('red');
    // One that is not a transform is none, as in SVG.
    for (const transform of ['translate(40%)', 'turn(4)', 'matrix(1 2)', 'scale(3', 'nonsense'])
      expect(await at(transform), transform).toBe('clear');
  });

  it('reads the style sheet and style attributes editors write, in the order CSS has them win', async () => {
    const fill = async (css: string, el: string) =>
      colourOf(
        pixelAt(
          await pixelsOf(
            (await drawSvg(svg(`<style>${css}</style><g id="top" class="outer">${el}</g>`), 32))
              .png,
          ),
          16,
          16,
        ),
      );
    const R = (more: string) => `<rect width="100" height="100" ${more}/>`;
    expect(await fill('.a{fill:#1a4}', R('class="a" fill="#e11"'))).toBe('green');
    expect(
      await fill(
        '/* x */ @media print{.a{fill:#111}} rect{fill:#e11} .a, .z {fill:#1a4}',
        R('class="a"'),
      ),
    ).toBe('green');
    expect(await fill('.a{fill:#1a4}', R('class="a" style="fill:#14e"'))).toBe('blue');
    expect(await fill('.a{fill:#1a4 !important}', R('class="a" style="fill:#14e"'))).toBe('green');
    expect(await fill('#top > .a{fill:#1a4} .a{fill:#e11}', R('class="a"'))).toBe('green');
    expect(await fill('.outer rect{fill:#1a4} *{fill:#e11}', R(''))).toBe('green');
    expect(
      await fill(
        'svg > rect{fill:#1a4} rect:hover{fill:#14e} > b{} .a..b{} rect{fill:#e11}',
        R(''),
      ),
    ).toBe('red');
    expect(await fill('<![CDATA[ rect.a#b.c{fill:#1a4} ]]>', R('id="b" class="c a"'))).toBe(
      'green',
    );
    // What a browser never ends, this does not either: the rest is the comment, the string or the rule.
    for (const css of [
      'rect{fill:#1a4} /* never closed',
      'rect{fill:#1a4} a{b:"never',
      'rect{fill:#1a4',
      '@media x{ rect{fill:#1a4}',
    ])
      expect(['green', 'dark']).toContain(await fill(css, R('')));
  });

  it('sets text in a font the app has, or in Inter, saying so', async () => {
    const text = (family: string) => svg(`<text y="60" font-size="40" ${family}>Logo</text>`);
    const swapped = await drawSvg(text('font-family="Futura, sans-serif"'));
    expect(swapped.notes[1]).toMatch(/^Its text is set in Futura, .* drawn in Inter/);
    for (const family of ['', 'font-family="sans-serif"', 'style="font: bold 12px/1 Inter"'])
      expect((await drawSvg(text(family))).notes).toHaveLength(1);
    const fonts = vi.fn(async () => new Map([['Lora', [new Uint8Array(4)]]]));
    const held = await drawSvg(text(`style="font: 40px 'Lora', serif"`), 64, { fonts });
    expect(fonts).toHaveBeenCalledWith(['Lora']);
    expect(held.notes).toHaveLength(1);
  });

  it('draws at a smaller size of its own accord when 1024 pixels would take too much', async () => {
    const heavy = svg(
      `<filter id="f">${'<feGaussianBlur stdDeviation="1"/>'.repeat(20)}</filter>${RED.replace('/>', ' filter="url(#f)"/>')}`,
    );
    const drawn = await drawSvg(heavy);
    expect(drawn.width).toBeLessThan(1024);
    expect(drawn.notes[1]).toMatch(/too complex to draw larger than \d+ pixels/);
    // Asked for, it is refused instead, saying what to do.
    const got = await refusal(heavy, 2048);
    expect(got.message).toContain('too complex to draw at 2048 pixels');
    expect(got.hint).toContain('smaller size');
  });
});

describe('an SVG that attacks', () => {
  // Drawn without the part that is not let through, which never reaches the renderer, and named in the notes.
  it.each([
    ['a script', '<script>fetch("//evil.example")</script>', /script|evil/, 'a script'],
    ['a script in CDATA', '<script><![CDATA[alert(1)]]></script>', /script|alert/, 'a script'],
    [
      'a script by another prefix',
      '<x:script xmlns:x="http://www.w3.org/2000/svg">alert(1)</x:script>',
      /script|alert/,
      'a script',
    ],
    [
      'an event attribute',
      '<rect width="1" height="1" onload="alert(1)" ONCLICK="alert(2)"/>',
      /alert|onload/i,
      'a script',
    ],
    [
      'a foreignObject',
      '<foreignObject width="9" height="9"><body xmlns="http://www.w3.org/1999/xhtml" onload="x()">hi</body></foreignObject>',
      /foreign|body|hi</,
      'HTML',
    ],
    ['an iframe', '<iframe src="https://evil.example"/>', /iframe|evil/, 'HTML'],
    [
      'an outside picture',
      '<image width="9" height="9" href="https://evil.example/a.png"/>',
      /evil|image/,
      'outside the file',
    ],
    [
      'a file on the server',
      '<image width="9" height="9" xlink:href="file:///etc/passwd"/>',
      /passwd|file:/,
      'outside the file',
    ],
    [
      'a private address',
      '<image width="9" height="9" href="http://169.254.169.254/latest"/>',
      /169/,
      'outside the file',
    ],
    [
      'a path',
      '<image width="9" height="9" href="../../secret.png"/>',
      /secret/,
      'outside the file',
    ],
    [
      'an outside use',
      '<use href="https://evil.example/a.svg#x"/>',
      /evil|<use/,
      'outside the file',
    ],
    [
      'an outside gradient',
      '<linearGradient id="q" href="//evil.example#g"/><rect width="1" height="1" fill="url(https://evil.example#g)"/>',
      /evil/,
      'outside the file',
    ],
    [
      'an outside filter picture',
      '<filter id="q"><feImage href="https://evil.example/a.png"/></filter>',
      /evil|feImage/,
      null,
    ],
    [
      'an outside style sheet',
      '<style>@import url("https://evil.example/a.css"); .b{fill:red}</style>',
      /evil|import/,
      'outside the file',
    ],
    [
      'an outside font',
      '<style>@font-face{font-family:x;src:url(https://evil.example/f.woff)}</style>',
      /evil|font-face/,
      'outside the file',
    ],
    [
      'an outside url in a style',
      '<rect width="1" height="1" style="fill:URL( \'https://evil.example\' );mask:url(#a) url(//evil.example)"/>',
      /evil/,
      'outside the file',
    ],
    [
      'a url spelt with escapes',
      '<rect width="1" height="1" style="fill:\\75rl(https://evil.example)"/>',
      /evil|\\/,
      null,
    ],
    [
      'an SVG as a picture',
      `<image width="9" height="9" href="data:image/svg+xml;base64,${btoa('<svg onload="alert(1)"/>')}"/>`,
      /svg\+xml/,
      'embedded picture',
    ],
    [
      'an SVG said to be a PNG',
      `<image width="9" height="9" href="data:image/png;base64,${btoa('<svg onload="alert(1)"/>        ')}"/>`,
      /<image/,
      'embedded picture',
    ],
    [
      'a picture that is not base64',
      '<image width="9" height="9" href="data:image/png,%89PNG"/><image width="9" height="9" href="data:image/png;base64,*"/>',
      /<image/,
      'embedded picture',
    ],
    [
      'an animation',
      '<rect width="1" height="1"><set attributeName="href" to="javascript:alert(1)"/></rect>',
      /javascript|<set/,
      'animation',
    ],
    ['sound', '<audio src="https://evil.example/a.mp3"/>', /audio|evil/, 'sound'],
    ['an instruction', '<?xml-stylesheet href="https://evil.example/a.css"?>', /evil|\?/, null],
    ['a comment', '<!-- <script>alert(1)</script> -->', /alert|--/, null],
    [
      'an editor’s own data',
      '<x:view xmlns:x="http://www.inkscape.org/x" x:href="https://evil.example"/><metadata>evil</metadata>',
      /evil|metadata/,
      null,
    ],
    [
      'a filter function',
      '<rect width="1" height="1" style="filter:blur(9999px)"/>',
      /9999/,
      'filter effect',
    ],
  ])('leaves out %s', async (_what, inside, never, said) => {
    const { sent, notes, png } = await drawSvg(svg(RED + inside), 32);
    expect(sent).not.toMatch(never);
    expect(quartersOf(await pixelsOf(png))).toEqual(['red', 'red', 'red', 'red']);
    if (said) expect(notes.at(-1)).toMatch(new RegExp(`^Left out of the drawing: .*${said}`));
    else expect(notes).toHaveLength(1);
  });

  it('draws what a link holds, and leads nowhere', async () => {
    const { sent, png } = await drawSvg(
      svg(`<a href="javascript:alert(1)" target="x">${RED}<text><a href="//b">w</a></text></a>`),
      32,
    );
    expect(sent).not.toMatch(/javascript|href|<a/);
    expect(quartersOf(await pixelsOf(png))[0]).toBe('red');
  });

  it('writes out only what it read: a value can’t end its attribute', async () => {
    const { sent } = await drawSvg(
      svg(
        `${RED}<g id="a&quot;&gt;&lt;script&gt;" class="x" style="fill:red&quot;&gt;"><path d="M0 0h1"/></g>`,
      ),
      32,
    );
    expect(sent).toContain('id="a&quot;&gt;&lt;script&gt;"');
    expect(sent).not.toMatch(/<script|class/);
  });

  // Refused before the renderer hears of it.
  it.each([
    [
      'an outside entity (XXE)',
      `<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><svg ${NS}><text>&x;</text></svg>`,
      'svg_malformed',
      'declares entities',
    ],
    [
      'a billion laughs',
      `<!DOCTYPE svg [<!ENTITY a "ha"><!ENTITY b "&a;&a;&a;">]><svg ${NS}><text>&b;</text></svg>`,
      'svg_malformed',
      'declares entities',
    ],
    ['an entity of no DTD', svg('<text>&boom;</text>'), 'svg_malformed', 'entity'],
    ['a bad character reference', svg('<text>&#0;</text>'), 'svg_malformed', 'character reference'],
    ['a bare ampersand', svg('<text>a & b</text>'), 'svg_malformed', '"&"'],
    ['a declaration', svg('<!ELEMENT x ANY>'), 'svg_malformed', 'declaration'],
    ['a tag never closed', `<svg ${NS}><g>`, 'svg_malformed', 'cut short'],
    ['a tag closed twice', `<svg ${NS}></g></svg>`, 'svg_malformed', 'closes nothing'],
    ['a comment never closed', svg('<!-- '), 'svg_malformed', 'never closed'],
    ['an attribute given twice', svg('<g id="a" id="b"/>'), 'svg_malformed', 'twice'],
    ['an attribute with no quotes', svg('<g id=a/>'), 'svg_malformed', 'not well formed'],
    ['a bare <', svg('< g/>'), 'svg_malformed', '"<"'],
    ['two roots', `<svg ${NS}/><svg ${NS}/>`, 'svg_malformed', 'more than one root'],
    ['text round it', `<svg ${NS}/>hello`, 'svg_malformed', 'outside its root'],
    ['an empty DOCTYPE', '<!DOCTYPE svg PUBLIC "x', 'svg_malformed', 'never closed'],
    ['nothing at all', '<?xml version="1.0"?>', 'svg_malformed', 'empty'],
    [
      'a control character',
      svg('<g id="\u0001"/>'),
      'svg_malformed',
      'characters XML does not allow',
    ],
    ['a web page', '<!DOCTYPE html><html><body></body></html>', 'svg_not_svg', 'web page'],
    ['other XML', '<feed xmlns="http://www.w3.org/2005/Atom"/>', 'svg_not_svg', '<feed>'],
    ['another namespace’s svg', '<svg xmlns="urn:x"/>', 'svg_not_svg', '<svg>'],
    ['a size of nothing', svg(RED, 'width="0" height="10"'), 'svg_no_size', 'width'],
    ['a size below nothing', svg(RED, 'width="-5" height="10"'), 'svg_no_size', 'width'],
    ['a viewBox of nothing', svg(RED, 'viewBox="0 0 0 10"'), 'svg_no_size', 'viewBox'],
    ['a viewBox that is not one', svg(RED, 'viewBox="0 0 10"'), 'svg_no_size', 'four numbers'],
    ['a huge viewBox', svg(RED, 'viewBox="0 0 1e30 1e30"'), 'svg_no_size', 'too large'],
    ['a huge size', svg(RED, 'width="1e30" height="1"'), 'svg_no_size', 'too large'],
    [
      'a number no drawing has',
      svg('<path d="M10 10A9 9 0 0 1 1e38 118H46Z"/>'),
      'svg_bad_number',
      'number',
    ],
    [
      'a stroke wider than any picture',
      svg('<path d="M0 0q9 9 9 0" stroke="red" stroke-width="1e5"/>'),
      'svg_bad_number',
      'number',
    ],
    [
      'a scale past all sense',
      svg(`<g transform="scale(1e9)">${RED}</g>`),
      'svg_bad_number',
      'number',
    ],
    [
      'a filter that isn’t drawn',
      svg(
        `<filter id="f"><feTurbulence baseFrequency=".1"/></filter><g filter="url(#f)">${RED}</g>`,
      ),
      'svg_unsupported',
      'feTurbulence',
    ],
    ['nothing drawn', svg('<g/>'), 'svg_blank', 'came out empty'],
    ['nothing but what is left out', svg('<script/>'), 'svg_blank', 'a script'],
    ['nothing to take a size from', svg('<g/>', ''), 'svg_no_size', 'draws nothing'],
    [
      'a drawing wholly off its picture',
      svg(`<g opacity=".5" transform="translate(500)">${RED}</g>`),
      'svg_blank',
      'empty',
    ],
  ])('refuses %s, saying why', async (_what, file, code, words) => {
    const got = await refusal(file, 64);
    expect(got.code).toBe(code);
    expect(got.message).toContain(words);
    expect(got.hint).toBeTruthy();
  });

  it('refuses broken UTF-8, UTF-16, a size it can’t have and a file too large', async () => {
    expect(
      (await refusal(new Uint8Array([...bytesOf(`<svg ${NS}>`), 0xc3, 0x28]))).message,
    ).toContain('not UTF-8');
    expect((await refusal(new Uint8Array([0xff, 0xfe, 0x3c, 0]))).message).toContain('not UTF-8');
    for (const size of [0, -1, 15, 2049, 100.5, NaN])
      expect((await refusal(svg(RED), size)).code).toBe('svg_bad_size');
    expect((await refusal(svg(`<!--${'x'.repeat(2 * 1024 * 1024)}-->`))).code).toBe(
      'svg_too_large',
    );
    expect(reached).toEqual([]);
  });

  it.each([
    [
      'copies of copies (a use bomb)',
      () =>
        `<g id="a0">${RED}</g>${Array.from({ length: 12 }, (_, i) => `<g id="a${i + 1}">${`<use href="#a${i}"/>`.repeat(10)}</g>`).join('')}`,
      'shapes',
    ],
    ['a copy of itself', () => `<g id="a">${RED}<use href="#a"/></g>`, ''],
    [
      'two that copy each other',
      () => '<g id="a"><use href="#b"/></g><g id="b"><use href="#a"/></g>',
      '',
    ],
    [
      'a mask of itself',
      () => `<mask id="m"><g mask="url(#m)">${RED}</g></mask><g mask="url(#m)">${RED}</g>`,
      '',
    ],
    [
      'a mask masked by itself',
      () => `<mask id="m" mask="url(#m)">${RED}</mask><g mask="url(#m)">${RED}</g>`,
      '',
    ],
    [
      'a pattern of itself',
      () =>
        '<pattern id="p" width="1" height="1"><rect width="9" height="9" fill="url(#p)"/></pattern><rect width="9" height="9" fill="url(#p)"/>',
      '',
    ],
    ['too many elements', () => '<g/>'.repeat(10_001), '10,000 elements'],
    ['nesting too deep', () => `${'<g>'.repeat(70)}${'</g>'.repeat(70)}`, '64 elements deep'],
    [
      'a marker at every corner',
      () =>
        `<marker id="k">${'<path d="M0 0h1"/>'.repeat(50)}</marker><path marker-mid="url(#k)" d="M0 0${'h1v1'.repeat(1000)}"/>`,
      'marker',
    ],
    [
      'a thousand filter steps',
      () =>
        `<filter id="f">${'<feOffset/>'.repeat(1000)}</filter><rect width="1" height="1" filter="url(#f)"/>`,
      'steps',
    ],
    [
      'a filter far larger than the picture',
      () =>
        `<filter id="f" filterUnits="userSpaceOnUse" x="0" y="0" width="90000" height="90000"><feGaussianBlur stdDeviation="9"/></filter>${RED.replace('/>', ' filter="url(#f)"/>')}`,
      'filters',
    ],
    [
      'a million dashes',
      () => '<path d="M0 0H100V100" stroke="red" stroke-dasharray=".0001"/>',
      'dashes',
    ],
    ['a novel', () => `<text>${'word '.repeat(2000)}</text>`, 'letters'],
    [
      'a style sheet of thousands',
      () => `<style>${'.a{fill:red}'.repeat(1001)}</style>`,
      'selectors',
    ],
    [
      'styles on everything',
      () => `<style>${'g{fill:red}'.repeat(900)}</style>${'<g/>'.repeat(900)}`,
      'style sheet',
    ],
    ['full-size layers by the hundred', () => `<g opacity=".9">${RED}</g>`.repeat(900), 'layers'],
    [
      'layers within layers',
      () => `${'<g opacity=".9">'.repeat(60)}${RED}${'</g>'.repeat(60)}`,
      null,
    ],
    [
      'a stroke of ten thousand long curves',
      () =>
        `<path stroke="red" d="M0 0${Array.from({ length: 10_000 }, (_, i) => `Q${i % 97} ${i % 89} ${i % 83} ${i % 79}`).join('')}"/>`,
      'layers',
    ],
  ])('refuses %s without starting to draw it', async (_what, inside, words) => {
    const file = svg(inside());
    const ms = await cpuMsOfAsync(async () => {
      if (words === null) {
        expect((await drawSvg(file)).width).toBeLessThan(1024);
        return;
      }
      const got = await refusal(file, 1024);
      expect(got.code).toBe('svg_too_complex');
      expect(got.message).toContain(words);
      expect(reached).toEqual([]);
    });
    if (words !== null) expect(ms).toBeLessThan(cpuBudgetMs(1000));
  });

  it('counts the pictures inside it, however often each is drawn', async () => {
    const png = btoa(String.fromCharCode(...fixture('large.png')));
    const image = `<image id="i" width="9" height="9" href="data:image/png;base64,${png}"/>`;
    expect((await refusal(svg(image))).message).toContain('4 megapixels');
    const small = btoa(String.fromCharCode(...fixture('clear.png')));
    const copied = `<image id="i" width="9" height="9" href="data:image/png;base64,${small}"/>${'<use href="#i"/>'.repeat(120)}`;
    expect((await refusal(svg(copied), 64)).message).toContain('4 megapixels');
  });

  // resvg stops dead on a layer that lies wholly off the picture, and each stop costs its memory for good.
  it('keeps from the renderer what lies off the picture', async () => {
    const off = `<g id="o" opacity=".5"><rect x="500" width="50" height="50"/></g>`;
    const drawn = await drawSvg(svg(`${RED}${off}<use href="#o" x="-500"/>`), 64);
    expect(drawn.sent).toContain('<defs><g id="o"');
    expect(quartersOf(await pixelsOf(drawn.png))[3]).toBe('red');
    expect((await drawSvg(svg(`${RED}${off}<use href="#o" x="900"/>`), 64)).sent).toContain(
      '<defs><use',
    );
    const stuck = `<g id="s">${RED}${off}</g><use href="#s"/>`;
    expect((await refusal(svg(stuck.replace(off, off.replace('id="o"', ''))), 64)).code).toBe(
      'svg_not_drawn',
    );
  });

  it('says so when the renderer fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failing = { ...tools, renderPng: () => Promise.reject(new Error('unreachable')) };
    await expect(draw(bytesOf(svg(RED)), failing)).rejects.toMatchObject({ code: 'svg_not_drawn' });
  });
});

describe('time and memory', () => {
  // One pass over a long file, whatever it is long with: each of these took a pattern that scans again quadratic time.
  it.each([
    ['open brackets', () => '<'.repeat(400_000)],
    ['spaces in a tag', () => `<svg ${' '.repeat(1_500_000)}`],
    ['a name', () => `<svg ${'a'.repeat(1_500_000)}`],
    ['comments', () => `<svg ${NS}>${'<!---->'.repeat(200_000)}</svg>`],
    ['ampersands', () => svg(`<text>${'&amp;'.repeat(300_000)}</text>`)],
    ['bare ampersands', () => svg(`<text>${'&'.repeat(1_500_000)}</text>`)],
    ['a path of digits', () => svg(`<path d="M${'1'.repeat(1_500_000)}"/>`)],
    ['a path of points', () => svg(`<path d="M${'.'.repeat(1_500_000)}"/>`)],
    ['a length', () => svg(RED, `width="${'1'.repeat(1_500_000)}x"`)],
    ['a transform', () => svg(`<g transform="${'scale(1)'.repeat(180_000)}"/>`)],
    ['transform brackets', () => svg(`<g transform="${'('.repeat(1_500_000)}"/>`)],
    ['css comments', () => svg(`<style>${'/*'.repeat(700_000)}</style>`)],
    ['css strings', () => svg(`<style>${'"'.repeat(1_400_001)}</style>`)],
    ['css braces', () => svg(`<style>@a${'{'.repeat(1_400_000)}</style>`)],
    ['css urls', () => svg(`<rect style="fill:${'url('.repeat(350_000)}"/>`)],
    ['a data picture', () => svg(`<image href="data:${';base64'.repeat(200_000)}"/>`)],
    ['a doctype', () => `<!DOCTYPE ${'"" '.repeat(500_000)}`],
  ])('reads a long run of %s in one pass', async (_what, file) => {
    const bytes = bytesOf(file());
    const ms = await cpuMsOfAsync(() => draw(bytes, tools, 64).catch(() => undefined));
    expect(ms).toBeLessThan(cpuBudgetMs(1500));
  });

  it('draws the heaviest it lets through within a Worker’s memory and time', async () => {
    const heavy: [string, number][] = [
      // Layers in layers at the largest size, up to the memory allowed; a filter's steps at the default one.
      [`${'<g opacity=".9">'.repeat(3)}${RED}${'</g>'.repeat(3)}`, 2048],
      [`<mask id="m">${RED}</mask>${`<g mask="url(#m)">${RED}</g>`.repeat(8)}`, 2048],
      [
        `<filter id="f">${'<feGaussianBlur stdDeviation="4"/>'.repeat(5)}</filter>${RED.replace('/>', ' filter="url(#f)"/>')}`,
        1024,
      ],
    ];
    for (const [inside, size] of heavy) {
      const ms = await cpuMsOfAsync(() => drawSvg(svg(inside), size));
      expect(ms).toBeLessThan(cpuBudgetMs(12_000));
    }
    expect(wasmPeakBytes().resvg).toBeLessThanOrEqual(88 * 1024 * 1024);
  }, 60_000);
});
