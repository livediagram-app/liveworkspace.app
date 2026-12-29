// Opacity (docs/specs/030-site/site-model.md "Sections and nodes", "Rendering"; animation.md "Rendering"): any node's
// and a background picture's, read defensively, drawn as node rules (never a style attribute), composing with motion
// and with a logo's own Colours.
import { describe, expect, it } from 'vitest';
import {
  animationCss,
  baseCss,
  logoBaseRules,
  nodeDecls,
  opacityCss,
  parseProps,
  sectionCss,
  type NodeProps,
  type SiteNode,
} from './index';

const image = (props: NodeProps = {}, overrides?: SiteNode['overrides']): SiteNode => ({
  id: 'i1',
  type: 'image',
  props: { art: 'peaks', ...props },
  ...(overrides ? { overrides } : {}),
});

describe('opacity props', () => {
  it('keeps a whole per cent from 0 to 100, held to it, and drops what is not a number', () => {
    expect(parseProps({ opacity: 49.6, bgOpacity: 0 })).toEqual({ opacity: 50, bgOpacity: 0 });
    expect(parseProps({ opacity: 100, bgOpacity: 30 })).toEqual({ opacity: 100, bgOpacity: 30 });
    // Out of range is held to it.
    expect(parseProps({ opacity: -1, bgOpacity: 101 })).toEqual({ opacity: 0, bgOpacity: 100 });
    expect(parseProps({ opacity: '50', bgOpacity: Number.NaN })).toEqual({});
  });

  it('writes CSS only under full', () => {
    expect(opacityCss(undefined)).toBeNull();
    expect(opacityCss(100)).toBeNull();
    expect(opacityCss(50)).toBe('0.5');
    expect(opacityCss(0)).toBe('0');
  });
});

describe('a node’s opacity', () => {
  it('is its node rule, for every type, a section’s included', () => {
    expect(nodeDecls(image({ opacity: 50 }), 'desktop').opacity).toBe('0.5');
    for (const type of ['section', 'stack', 'text', 'button', 'link', 'icon', 'divider'] as const)
      expect(nodeDecls({ id: 'x', type, props: { opacity: 70 } }, 'desktop').opacity).toBe('0.7');
    expect(nodeDecls(image(), 'desktop').opacity).toBeUndefined();
    expect(nodeDecls(image({ opacity: 100 }), 'desktop').opacity).toBeUndefined();
  });

  it('may differ at Tablet and Phone, going back to full where it is not set', () => {
    const css = sectionCss({
      id: 'r1',
      type: 'section',
      props: {},
      children: [image({ opacity: 60 }, { tablet: { opacity: 30 }, phone: { opacity: 100 } })],
    });
    expect(css).toContain('.n-i1{');
    expect(css).toMatch(/\.n-i1\{[^}]*opacity:0\.6/);
    expect(css).toMatch(/max-width: 1023px\)\{[^@]*\.n-i1\{opacity:0\.3\}/);
    expect(css).toMatch(/max-width: 639px\)\{[^@]*\.n-i1\{opacity:revert-layer\}/);
  });

  it('is a logo’s multiplier, so its soft Colours and its full strength under the pointer keep it', () => {
    const d = nodeDecls(image({ logo: true, opacity: 50 }), 'desktop');
    expect(d.opacity).toBeUndefined();
    expect(d['--ls-op']).toBe('0.5');
    const rules = logoBaseRules('.ls-site', 'ls-page', 639, false).join('\n');
    expect(rules).toContain('opacity:calc(var(--ls-logo-o,0.62)*var(--ls-op,1))');
    expect(rules).toMatch(/\.ls-lgo:hover[^{]*\{[^}]*opacity:var\(--ls-op,1\)/);
  });

  it('is kept by an entrance and the reveal: they fade to it, never to full', () => {
    const anim = animationCss({ motion: 'calm' }, { root: '.ls-site', layer: 'ls-base' });
    // Waiting, transparent over the node's own (unlayered) rule.
    expect(anim).toMatch(/\{opacity:0!important\}/);
    // The entrance names no end, so it ends at the node's own opacity.
    expect(anim).toContain('@keyframes ls-a{from{opacity:0;');
    expect(anim).not.toMatch(/@keyframes ls-a\{[^}]*\}[^}]*to\{/);
    const base = baseCss({ motion: true });
    const rise = base.slice(base.indexOf('@keyframes ls-rise'));
    expect(rise).toMatch(/^@keyframes ls-rise\{from\{opacity:0;[^}]*\}to\{transform:none\}\}/);
  });
});

describe('a background picture’s opacity', () => {
  it('is the host’s --ls-bgo, read by the picture and the video, not the overlay or the content', () => {
    const d = nodeDecls(
      { id: 'r1', type: 'section', props: { bgMedia: 'picture', bgOpacity: 30 } },
      'desktop',
    );
    expect(d['--ls-bgo']).toBe('0.3');
    expect(d.opacity).toBeUndefined();
    expect(
      nodeDecls({ id: 'r1', type: 'section', props: { bgMedia: 'picture' } }, 'desktop')[
        '--ls-bgo'
      ],
    ).toBeUndefined();
    // Kept, unshown, without a picture.
    expect(
      nodeDecls({ id: 'r1', type: 'section', props: { bgOpacity: 30 } }, 'desktop')['--ls-bgo'],
    ).toBeUndefined();
    const base = baseCss({ motion: false });
    expect(base).toMatch(/\.ls-bg>:is\(img,video,svg\)\{[^}]*opacity:var\(--ls-bgo,1\)/);
    expect(base).toMatch(/\.ls-bg-tint\{[^}]*opacity:var\(--ls-ov-o,0\.5\)/);
  });
});
