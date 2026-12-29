// A node's own animation (docs/specs/030-site/animation.md): the model, its attributes and rules, the shared rules a
// page that animates carries, and reduced motion.
import { describe, expect, it } from 'vitest';
import {
  animationCss,
  animAttrs,
  animNodeRules,
  defaultSiteTheme,
  designCss,
  HOVER_TRANSITION,
  parseAnim,
  parseProps,
  parseSite,
  renderSitePage,
  sectionCss,
  siteSharedCss,
  STILL_CLASS,
  themeAnimTiming,
  type Site,
  type SiteNode,
} from './index';

const text = (id: string, t: string, props: SiteNode['props'] = {}): SiteNode => ({
  id,
  type: 'text',
  props: { text: t, textStyle: 'body', ...props },
});

function siteWith(root: SiteNode): Site {
  return {
    v: 1,
    settings: { name: 'Quarry & Lane', language: 'en-GB' },
    theme: defaultSiteTheme(),
    pages: [{ id: 'home', route: '/', title: 'Home' }],
    sections: [{ id: 's1', pageId: 'home', kind: 'features', root }],
  };
}

const grid: SiteNode = {
  id: 'items',
  type: 'stack',
  props: { direction: 'grid', columns: 3, anim: { effect: 'fade-up', stagger: 90 } },
  children: [text('a', 'One'), text('b', 'Two'), text('c', 'Three')],
};

describe('the model', () => {
  it('keeps a valid animation and clamps its timings', () => {
    expect(
      parseAnim({
        effect: 'zoom-in',
        duration: 99_999,
        delay: -4,
        easing: 'bouncy',
        repeat: true,
        stagger: 5,
      }),
    ).toEqual({ effect: 'zoom-in', duration: 3000, easing: 'bouncy', repeat: true, stagger: 20 });
    expect(parseAnim({ effect: 'spin' })).toBeUndefined();
    expect(parseAnim({ effect: 'fade', easing: 'wobbly', repeat: 'yes' })).toEqual({
      effect: 'fade',
    });
  });

  it('reads anim, hover and reveal as props, and drops them from Tablet and Phone', () => {
    expect(parseProps({ anim: { effect: 'flip' }, hover: 'lift' })).toEqual({
      anim: { effect: 'flip' },
      hover: 'lift',
    });
    expect(parseProps({ hover: 'wiggle' })).toEqual({});
    const site = parseSite(
      siteWith({
        id: 'r1',
        type: 'section',
        props: { anim: { effect: 'fade' } },
        overrides: {
          phone: { anim: { effect: 'flip' }, hover: 'grow', reveal: 'theme', hidden: true },
        },
        children: [],
      }),
      defaultSiteTheme(),
    )!;
    const root = site.sections[0]!.root;
    expect(root.props.anim).toEqual({ effect: 'fade' });
    expect(root.overrides?.phone).toEqual({ hidden: true });
  });

  it("takes the theme's Motion timing, Calm's when it is None", () => {
    expect(themeAnimTiming({ motion: 'snappy' }).duration).toBe(240);
    expect(themeAnimTiming({ motion: 'none' })).toEqual(themeAnimTiming({ motion: 'calm' }));
  });
});

describe('rendering', () => {
  it('marks a node with its effect, and each one that staggers or repeats', () => {
    expect(animAttrs({ type: 'image', props: { anim: { effect: 'blur-in' } } })).toBe(
      ' data-anim="blur-in"',
    );
    expect(animAttrs(grid)).toBe(' data-anim="fade-up" data-anim-each');
    expect(
      animAttrs({
        type: 'button',
        props: { anim: { effect: 'fade', repeat: true }, hover: 'glow' },
      }),
    ).toBe(' data-anim="fade" data-anim-repeat data-hover="glow"');
    // A hover only where it means something (a button, a group, a picture), and stagger only on a box.
    expect(animAttrs({ type: 'text', props: { hover: 'lift' } })).toBe('');
    expect(animAttrs({ type: 'text', props: { anim: { effect: 'fade', stagger: 80 } } })).toBe(
      ' data-anim="fade"',
    );
  });

  it("writes every timing on the node's own rule, the theme's where it sets none", () => {
    const [own] = animNodeRules(text('t', 'Hi', { anim: { effect: 'fade', delay: 300 } }));
    expect(own).toBe(
      '.n-t{--ls-a-dur:var(--ls-a-dur0);--ls-a-delay:300ms;--ls-a-ease:var(--ls-a-ease0);--ls-a-step:0ms}',
    );
    const [timed] = animNodeRules(
      text('t', 'Hi', { anim: { effect: 'fade', duration: 900, easing: 'linear' } }),
    );
    expect(timed).toContain('--ls-a-dur:900ms');
    expect(timed).toContain('--ls-a-ease:linear');
    expect(animNodeRules(text('t', 'Hi'))).toEqual([]);
  });

  it("gives each staggered child its turn, past a group's background", () => {
    const rules = animNodeRules(grid);
    expect(rules[0]).toContain('--ls-a-step:90ms');
    expect(rules.slice(1)).toEqual([
      '.n-items>:nth-child(2 of :not(.ls-bg)){--ls-a-i:1}',
      '.n-items>:nth-child(3 of :not(.ls-bg)){--ls-a-i:2}',
    ]);
    const section: SiteNode = {
      id: 'sec',
      type: 'section',
      props: { anim: { effect: 'fade', stagger: 50 } },
      children: Array.from({ length: 14 }, (_, i) => text(`k${i}`, 'x')),
    };
    const many = animNodeRules(section);
    expect(many).toContain('.n-sec>.ls-in>:nth-child(12){--ls-a-i:11}');
    expect(many.at(-1)).toBe('.n-sec>.ls-in>:nth-child(n+13){--ls-a-i:11}');
    expect(sectionCss(section)).toContain('.n-sec>.ls-in>:nth-child(2){--ls-a-i:1}');
  });

  it("draws a Rise heading's words one by one, named as the whole heading", () => {
    const heading = text('h', 'Bread worth\nthe wait', {
      textStyle: 'h2',
      anim: { effect: 'rise' },
    });
    // The page's only heading, so its <h1> (site-model.md "A page has one <h1>").
    const { html } = renderSitePage(
      siteWith({ id: 'r1', type: 'section', props: {}, children: [heading] }),
      'home',
    );
    expect(html).toContain(
      'data-anim="rise" data-anim-each aria-label="Bread worth\nthe wait"><span class="ls-w">Bread</span> <span class="ls-w">worth</span>\n<span class="ls-w">the</span> <span class="ls-w">wait</span></h1>',
    );
    expect(animNodeRules(heading)).toContain('.n-h>:nth-child(4){--ls-a-i:3}');
    // Rise on body words, or on anything else, is the node rising whole.
    expect(
      renderSitePage(
        siteWith({
          id: 'r1',
          type: 'section',
          props: {},
          children: [text('p', 'Plain words', { anim: { effect: 'rise' } })],
        }),
        'home',
      ).html,
    ).toContain('data-anim="rise">Plain words</p>');
  });

  it('adds the shared rules only to a page where something animates, and to the editor always', () => {
    const still = siteWith({ id: 'r1', type: 'section', props: {}, children: [text('t', 'Hi')] });
    expect(renderSitePage(still, 'home').css).not.toContain('@keyframes ls-a');
    const moving = siteWith({ id: 'r1', type: 'section', props: {}, children: [grid] });
    const css = renderSitePage(moving, 'home').css;
    expect(css).toContain('@keyframes ls-a');
    expect(css).toContain('--ls-a-step:90ms');
    const editor = siteSharedCss(still, { motion: false, editor: true, animation: true });
    expect(editor).toContain('@keyframes ls-a');
    // Hovers play on the canvas as on the published page (animation.md "The editor and Preview").
    expect(editor).toContain('[data-hover="lift"]:hover');
    expect(css).toContain('[data-hover="lift"]:hover');
    expect(css).toContain(`[data-hover]{transition:${HOVER_TRANSITION}}`);
  });
});

describe('the shared rules', () => {
  const css = animationCss({ motion: 'calm' }, { root: '.ls-site', layer: 'ls-base' });

  it('hides a waiting node only once the script has marked the root ready, and only on screen', () => {
    const hidden = /@media screen\{([^{]*)\{opacity:0!important\}\}/.exec(css)?.[1] ?? '';
    expect(hidden).toBeTruthy();
    for (const sel of hidden.split(',')) expect(sel).toMatch(/^\.ls-site\.ls-anim-ready /);
    expect(hidden).toContain(':not(.ls-a-in):not(.ls-a-seen)');
  });

  it('moves by transform, opacity and filter alone, so nothing around it shifts', () => {
    const frames = /@keyframes ls-a\{from\{([^}]*)\}\}/.exec(css)?.[1] ?? '';
    const props = frames.split(';').map((d) => d.split(':')[0]);
    expect(props.sort()).toEqual(['filter', 'opacity', 'transform']);
  });

  it('under reduced motion moves nothing: a plain short fade with no wait', () => {
    const reduced = /@media \(prefers-reduced-motion: reduce\)\{([^]*?\}\})/.exec(css)?.[1] ?? '';
    for (const d of [
      '--ls-a-from:none!important',
      '--ls-a-blur:none!important',
      '--ls-a-dur:200ms!important',
      '--ls-a-delay:0ms!important',
      '--ls-a-step:0ms!important',
    ])
      expect(reduced).toContain(d);
    // A hover that moves is only for those who have not asked for less motion.
    expect(css).toMatch(
      /@media \(hover: hover\) and \(prefers-reduced-motion: no-preference\)\{[^@]*\[data-hover="lift"\]:hover/,
    );
  });

  it("sets the theme's default timing on the root", () => {
    expect(css).toContain(
      '.ls-site{--ls-a-dur0:700ms;--ls-a-ease0:cubic-bezier(0.22, 1, 0.36, 1)}',
    );
  });
});

describe("the theme's Motion on the canvas", () => {
  const revealing = siteWith({
    id: 'r1',
    type: 'section',
    props: {},
    children: [
      text('t', 'Hi', { reveal: 'theme' }),
      {
        id: 'mq',
        type: 'stack',
        props: { marquee: true },
        children: [text('l1', 'Acme'), text('l2', 'Globex')],
      },
    ],
  });
  const editor = renderSitePage(revealing, 'home', { editor: true });
  const published = renderSitePage(revealing, 'home');

  it('draws the theme Motion in the editor as on the published page', () => {
    for (const page of [editor, published]) {
      expect(page.css).toContain('.ls-btn:hover{transform:translateY(-2px)}');
      expect(page.html).toContain('ls-reveal');
      // The marquee's repeat is drawn, so it joins up as it runs.
      expect(page.html.match(/class="ls-mq-run"/g)).toHaveLength(2);
    }
  });

  it("plays a reveal from the canvas's observer, not the page's scroll, in the editor alone", () => {
    expect(editor.css).not.toContain('animation-timeline:view()');
    expect(editor.css).toContain(
      '.ls-site.ls-anim-ready .ls-reveal:not(.ls-a-in):not(.ls-a-seen){opacity:0!important}',
    );
    expect(editor.css).toContain(
      '.ls-site .ls-reveal.ls-a-in{animation:ls-rise var(--ls-motion) var(--ls-ease) backwards}',
    );
    expect(published.css).toContain('animation-timeline:view()');
    expect(published.css).not.toContain('.ls-reveal:not(.ls-a-in)');
  });

  it('draws none of it for a still theme', () => {
    const still = { ...revealing, theme: { ...revealing.theme, motion: 'none' as const } };
    expect(renderSitePage(still, 'home', { editor: true }).css).not.toContain('ls-rise');
  });

  it("gates a moving design's drawings on the editor's own Reduce Motion", () => {
    const moving = [{ kind: 'design' as const, design: 'aurora' as const, moving: true }];
    const [, motion] = designCss(defaultSiteTheme(), moving, {
      motion: true,
      editor: true,
    }).split('@media (prefers-reduced-motion: no-preference)');
    expect(motion).toContain(`.ls-site:not(.${STILL_CLASS})`);
    expect(motion).not.toMatch(/\.ls-site(?![\w-]|:not)/);
    const [, publishedMotion] = designCss(defaultSiteTheme(), moving, { motion: true }).split(
      '@media (prefers-reduced-motion: no-preference)',
    );
    expect(publishedMotion).not.toContain(STILL_CLASS);
  });
});
