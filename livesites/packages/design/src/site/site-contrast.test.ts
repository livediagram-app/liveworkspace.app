// The contrast check of a whole site, as it is drawn (docs/specs/030-site/site-model.md "Contrast check").
import { describe, expect, it } from 'vitest';
import {
  THEME_PRESETS,
  contrastLines,
  contrastRatio,
  darkPalette,
  defaultSiteTheme,
  drawnSchemes,
  editColour,
  fixSiteContrast,
  readablePalette,
  siteContrast,
  themeVariables,
  withReadableDark,
  type NodeProps,
  type SectionKind,
  type Site,
  type SiteNode,
  type SiteTheme,
} from './index';

const light: SiteTheme = {
  ...defaultSiteTheme(),
  palette: {
    background: '#ffffff',
    surface: '#f3f3f3',
    text: '#141414',
    muted: '#555555',
    accent: '#b3361e',
    'accent-ink': '#ffffff',
  },
};
delete light.dark;

const text = (id: string, props: NodeProps = {}): SiteNode => ({
  id,
  type: 'text',
  props: { text: `Words ${id}`, textStyle: 'small', ...props },
});
const box = (id: string, props: NodeProps, children: SiteNode[]): SiteNode => ({
  id,
  type: 'stack',
  props,
  children,
});
const siteWith = (
  props: NodeProps,
  children: SiteNode[],
  theme: SiteTheme = light,
  kind: SectionKind = 'hero',
): Site => ({
  v: 1,
  settings: { name: 'Fieldwork' },
  theme,
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections: [
    {
      id: 's',
      pageId: kind === 'header' ? '@header' : 'home',
      kind,
      root: { id: 'r', type: 'section', props, children },
    },
  ],
});
const found = (site: Site) =>
  siteContrast(site).flatMap((f) => f.places.map((p) => `${f.scheme} ${p.node.id}`));
const colourOf = (site: Site, id: string) => {
  const walk = (n: SiteNode): SiteNode | undefined =>
    n.id === id ? n : n.children?.map(walk).find(Boolean);
  return walk(site.sections[0]!.root)!;
};
const ACCENT = { token: 'accent' } as const;
const TEXT = { token: 'text' } as const;

describe('siteContrast reads each section as it is drawn', () => {
  it('judges words on their nearest painted ground, an ancestor’s or their own', () => {
    const grey = { hex: '#bbbbbb' };
    expect(found(siteWith({}, [text('a', { color: grey })]))).toEqual(['light a']);
    expect(found(siteWith({ background: TEXT }, [text('a', { color: grey })]))).toEqual([]);
    expect(
      found(
        siteWith({ background: TEXT }, [
          box('b', { background: { hex: '#ffffff' } }, [text('a', { color: grey })]),
        ]),
      ),
    ).toEqual(['light a']);
    expect(found(siteWith({}, [text('a', { color: grey, background: TEXT })]))).toEqual([]);
    // A band whose words were never given a colour of their own: the page's text on itself.
    expect(found(siteWith({ background: TEXT }, [text('a')]))).toEqual(['light a']);
  });

  it('asks 4.5 of small words, 3 of large ones and of an icon', () => {
    const mid = { hex: '#8a8a8a' };
    expect(contrastRatio('#8a8a8a', '#ffffff')).toBeGreaterThan(3);
    const site = siteWith({}, [
      text('small', { color: mid }),
      text('big', { color: mid, textStyle: 'h1' }),
      { id: 'icon', type: 'icon', props: { icon: 'quote', color: mid } },
    ]);
    expect(found(site)).toEqual(['light small']);
  });

  it('skips what sits on a picture, gradient or design, and judges a card inside', () => {
    const faint = text('a', { color: { hex: '#cccccc' } });
    const grounds: NodeProps[] = [
      { bgMedia: 'picture' },
      { background: { kind: 'gradient', from: TEXT, to: ACCENT } },
      { background: { kind: 'design', design: 'aurora' } },
    ];
    for (const props of grounds) {
      expect(found(siteWith(props, [faint]))).toEqual([]);
      const card = box('c', { background: { token: 'surface' } }, [faint]);
      expect(found(siteWith(props, [card]))).toEqual(['light a']);
    }
    // A pattern is drawn thin over one colour: that colour is its ground.
    expect(found(siteWith({ background: { kind: 'pattern', pattern: 'dots' } }, [faint]))).toEqual([
      'light a',
    ]);
    // The accent a design picks for its words is its own: a card on it is not guessed at.
    const inDesign = box('c', { background: ACCENT }, [text('a', { color: ACCENT })]);
    expect(
      found(siteWith({ background: { kind: 'design', design: 'aurora' } }, [inDesign])),
    ).toEqual([]);
  });

  it('follows each width’s own colours, and leaves out what is hidden there', () => {
    const phone: SiteNode = {
      ...text('a'),
      overrides: { phone: { color: { hex: '#dddddd' } } },
    };
    expect(found(siteWith({}, [phone]))).toEqual(['light a']);
    phone.overrides!.phone!.hidden = true;
    expect(found(siteWith({}, [phone]))).toEqual([]);
    expect(found(siteWith({}, [text('a', { hidden: true, color: { hex: '#dddddd' } })]))).toEqual(
      [],
    );
  });

  it('judges a card on a picture in the page’s own words, not the overlay’s', () => {
    const over = { bgMedia: 'picture', bgOverlay: TEXT } as const;
    const card = (color?: NodeProps['color']) =>
      box('c', { background: { token: 'surface' } }, [
        text('a', color ? { color } : {}),
        { id: 'go', type: 'button', props: { text: 'Go' } },
        { id: 'l', type: 'link', props: { text: 'More' } },
      ]);
    for (const host of [
      siteWith(over, [text('on'), card()]),
      siteWith({}, [box('h', over, [text('on'), card()])]),
    ])
      expect(found(host)).toEqual([]);
    expect(found(siteWith(over, [card({ hex: '#cccccc' })]))).toEqual(['light a']);
    expect(found(siteWith({}, [box('h', over, [card({ hex: '#cccccc' })])]))).toEqual(['light a']);
  });

  it('judges a button on an Accent overlay, which turns over, and a card on it in its own colours', () => {
    const over = { bgMedia: 'picture', bgOverlay: ACCENT } as const;
    const go: SiteNode = { id: 'go', type: 'button', props: { text: 'Go' } };
    const inCard: SiteNode = { ...go, id: 'in' };
    const card = box('c', { background: { token: 'surface' } }, [text('a'), inCard]);
    const both = (theme?: SiteTheme) => [
      siteWith(over, [go, card], theme),
      siteWith({}, [box('h', over, [go, card])], theme),
    ];
    for (const site of both()) expect(found(site)).toEqual([]);
    const faint = { ...light, palette: { ...light.palette, 'accent-ink': '#b36a5e' } };
    for (const site of both(faint)) expect(found(site).sort()).toEqual(['light go', 'light in']);
  });

  it('judges a Bar header in the surface it takes where the palette is dark', () => {
    const bar = siteWith(
      { background: TEXT, color: { token: 'background' } },
      [
        { id: 'l', type: 'link', props: { text: 'Shop' } },
        { id: 'n', type: 'nav', props: {} },
      ],
      { ...withReadableDark(light), darkMode: 'system' },
      'header',
    );
    expect(found(bar)).toEqual([]);
  });

  it('counts see-through words and boxes at the colour they come to', () => {
    expect(found(siteWith({}, [text('a', { opacity: 40 })]))).toEqual(['light a']);
    expect(found(siteWith({}, [box('b', { opacity: 40 }, [text('a')])]))).toEqual(['light a']);
    expect(found(siteWith({}, [text('a', { opacity: 90 })]))).toEqual([]);
    expect(found(siteWith({}, [text('a', { opacity: 0 })]))).toEqual([]);
  });

  it('reads the palettes visitors see', () => {
    expect(drawnSchemes(light)).toEqual(['light']);
    const site = siteWith({}, [text('a', { color: { hex: '#444444' } })]);
    const as = (darkMode: SiteTheme['darkMode']) =>
      found({ ...site, theme: { ...light, darkMode } });
    expect(as(undefined)).toEqual([]);
    expect(as('system')).toEqual(['dark a']);
    expect(as('always')).toEqual(['dark a']);
  });

  it('judges a band in the text colour with the colours it swaps to in the dark', () => {
    const band = siteWith(
      { background: TEXT, color: { token: 'background' } },
      [text('a', { color: ACCENT }), text('b')],
      { ...light, darkMode: 'system' },
    );
    expect(found(band)).toEqual([]);
  });

  it('judges a form box’s typed words and the page links', () => {
    const theme = editColour(light, 'text', '#c8c8c8');
    const site = siteWith(
      { background: { hex: '#000000' }, color: { hex: '#ffffff' } },
      [
        { id: 'f', type: 'field', props: { text: 'Your name' } },
        { id: 'n', type: 'nav', props: {} },
      ],
      theme,
    );
    const [fail] = siteContrast(site).filter((f) => f.places.length);
    expect(fail!.places.map((p) => p.node.id)).toEqual(['f', 'n']);
    expect(fail!.pair?.label).toBe('Text on the Background');
  });

  it('keeps small accent words on a band readable, and a heading in the accent it had', () => {
    // 3.4 to 1 on the text colour: enough for a heading or a button, not for an eyebrow.
    const theme = editColour(light, 'accent', '#b3361e');
    const ratio = contrastRatio('#b3361e', '#141414');
    expect(ratio).toBeGreaterThan(3);
    expect(ratio).toBeLessThan(4.5);
    const vars = themeVariables(theme);
    expect(vars['--ls-band-accent']).toBe('#b3361e');
    expect(vars['--ls-band-at']).toBe('#ffffff');
    const band = siteWith(
      { background: TEXT, color: { token: 'background' } },
      [text('eyebrow', { color: ACCENT }), text('h', { color: ACCENT, textStyle: 'h1' })],
      theme,
    );
    expect(found(band)).toEqual([]);
  });
});

describe('what the check says', () => {
  const label = () => 'Hero';
  it('names the section and the words, the worst few, then a count', () => {
    const shades = ['#eeeeee', '#dddddd', '#cccccc', '#bbbbbb', '#aaaaaa'];
    const site = siteWith(
      {},
      shades.flatMap((hex, i) => [
        text(`a${i}`, { color: { hex } }),
        text(`b${i}`, { color: { hex } }),
      ]),
    );
    const lines = contrastLines(site, siteContrast(site), label);
    expect(lines).toHaveLength(4);
    expect(lines[0]).toBe(
      '“Words a0” in the Hero on Home is 1.1:1 (needs 4.5:1), section s node a0, and 1 more in the same colours',
    );
    expect(lines[3]).toBe('2 more colour pairs are hard to read');
  });

  it('names a pair of the palette no section draws yet', () => {
    const site = siteWith({}, [], editColour(light, 'muted', '#cccccc'));
    expect(contrastLines(site, siteContrast(site), label).join('; ')).toMatch(
      /Muted Text on the Background is 1\.6:1/,
    );
  });
});

describe('fixSiteContrast', () => {
  it('moves a palette colour where that breaks nothing', () => {
    const site = siteWith(
      {},
      [text('a', { color: { token: 'muted' } })],
      editColour(light, 'muted', '#999999'),
    );
    const fix = fixSiteContrast(site);
    expect(fix.left).toEqual([]);
    expect(fix.site.sections).toBe(site.sections);
    expect(fix.site.theme.palette.muted).not.toBe('#999999');
  });

  it('gives the words their own colour where the accent would stop reading elsewhere', () => {
    // On the page's white and on a black card at once, no one accent reads.
    const site = siteWith({}, [
      text('page', { color: ACCENT }),
      box('c', { background: { hex: '#1a1a1a' } }, [text('card', { color: ACCENT })]),
    ]);
    expect(found(site)).toEqual(['light card']);
    const fix = fixSiteContrast(site);
    expect(siteContrast(fix.site)).toEqual([]);
    expect(fix.site.theme).toBe(site.theme);
    expect(colourOf(fix.site, 'page').props.color).toEqual(ACCENT);
    expect(colourOf(fix.site, 'card').props.color).toEqual({ token: 'background' });
  });

  it('changes a phone’s colour alone where only the phone fails', () => {
    const node = { ...text('a'), overrides: { phone: { color: { hex: '#eeeeee' } } } };
    const fixed = colourOf(fixSiteContrast(siteWith({}, [node])).site, 'a');
    expect(fixed.props.color).toEqual(fixed.overrides?.phone?.color ?? TEXT);
    expect(siteContrast(siteWith({}, [fixed]))).toEqual([]);
  });

  it('keeps every width reading where each has a ground of its own', () => {
    const node: SiteNode = {
      ...text('a', { background: { hex: '#ffffff' }, color: { hex: '#eeeeee' } }),
      overrides: { phone: { background: { hex: '#000000' } } },
    };
    const fix = fixSiteContrast(siteWith({}, [node]));
    expect(siteContrast(fix.site)).toEqual([]);
    const fixed = colourOf(fix.site, 'a');
    expect(fixed.overrides?.phone?.color).toEqual({ hex: '#eeeeee' });
  });

  it('fixes one pair and leaves the others', () => {
    const site = siteWith({}, [
      text('a', { color: { hex: '#eeeeee' } }),
      text('b', { color: { hex: '#dddddd' } }),
    ]);
    const [first] = siteContrast(site);
    const fix = fixSiteContrast(site, first!.key);
    expect(fix).toMatchObject({ fixed: 1, left: [] });
    expect(found(fix.site)).toEqual(['light b']);
  });

  it('leaves locked colours alone and says what it can’t fix', () => {
    const theme = {
      ...editColour(light, 'text', '#c8c8c8'),
      locks: ['text', 'background', 'surface'],
    } as SiteTheme;
    const site = siteWith({}, [{ id: 'f', type: 'field', props: { text: 'Your name' } }], theme);
    const fix = fixSiteContrast(site);
    expect(fix.site.theme.palette.text).toBe('#c8c8c8');
    expect(fix.left.some((f) => f.places.some((p) => p.node.id === 'f'))).toBe(true);
  });

  it('gives a derived dark palette an accent that reads, as the theme’s own dark pair', () => {
    const brutal = { ...THEME_PRESETS.find((p) => p.id === 'brutal')!.theme };
    delete brutal.dark;
    brutal.darkMode = 'system';
    const site = siteWith({}, [text('a', { color: ACCENT })], brutal);
    expect(found(site)).toEqual(['dark a']);
    const fix = fixSiteContrast(site);
    expect(siteContrast(fix.site)).toEqual([]);
    expect(fix.site.theme.palette).toEqual(brutal.palette);
    expect(fix.site.theme.dark).toBeDefined();
  });

  it('edits a component once for every section that shows it, and nothing when all reads', () => {
    const site = siteWith({}, []);
    const root: SiteNode = {
      id: 'cr',
      type: 'section',
      props: {},
      children: [text('a', { color: { hex: '#eeeeee' } })],
    };
    const use = {
      pageId: 'home',
      kind: 'hero' as const,
      root: { ...root, id: 'x' },
      componentId: 'c',
    };
    const withUses: Site = {
      ...site,
      components: [{ id: 'c', name: 'Banner', kind: 'hero', root }],
      sections: [
        { ...use, id: 's1' },
        { ...use, id: 's2' },
      ],
    };
    expect(siteContrast(withUses)[0]!.places).toHaveLength(1);
    const fix = fixSiteContrast(withUses);
    expect(siteContrast(fix.site)).toEqual([]);
    expect(fix.site.sections).toBe(withUses.sections);
    expect(fixSiteContrast(fix.site).site).toBe(fix.site);
  });

  it('never breaks a pair that passed, whatever the palette', () => {
    const accents = ['#f7a93b', '#ffee00', '#8899aa', '#102030', '#ff66cc', '#777777'];
    for (const preset of THEME_PRESETS)
      for (const accent of accents) {
        const theme: SiteTheme = {
          ...editColour(preset.theme, 'accent', accent),
          darkMode: 'system',
        };
        const site = siteWith(
          { background: TEXT, color: { token: 'background' } },
          [
            text('a', { color: ACCENT }),
            box('b', { background: { token: 'surface' } }, [
              text('c', { color: ACCENT }),
              text('d'),
            ]),
            box('e', { background: ACCENT, color: { token: 'accent-ink' } }, [text('f')]),
            { id: 'g', type: 'button', props: { text: 'Go' } },
          ],
          theme,
        );
        const before = new Set(siteContrast(site).map((f) => f.key));
        const fix = fixSiteContrast(site);
        const after = siteContrast(fix.site).map((f) => f.key);
        expect(
          after.filter((k) => !before.has(k)),
          `${preset.id} ${accent}`,
        ).toEqual([]);
        expect(after.length, `${preset.id} ${accent}`).toBeLessThanOrEqual(before.size);
      }
  });
});

describe('a palette being made', () => {
  it('has an accent that reads as small words on the page and its surfaces, unless it is locked', () => {
    const faint = { ...light.palette, accent: '#e0762f', 'accent-ink': '#000000' };
    const made = readablePalette(faint);
    for (const ground of [made.background, made.surface])
      expect(contrastRatio(made.accent, ground)).toBeGreaterThanOrEqual(4.5);
    expect(readablePalette(faint, ['accent']).accent).toBe('#e0762f');
  });

  it('gets a dark pair of its own only where the derived accent would not read', () => {
    const made = withReadableDark(editColour(light, 'accent', '#7a1010'));
    const d = darkPalette(made);
    expect(made.dark).toBeDefined();
    expect(contrastRatio(d.accent, d.surface)).toBeGreaterThanOrEqual(4.5);
    expect(withReadableDark(made)).toBe(made);
  });
});
