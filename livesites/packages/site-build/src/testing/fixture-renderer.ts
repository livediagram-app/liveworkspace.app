// A stand-in for the site model's renderer in the build's tests: the same shape of output (one `.ls-site` root with
// the theme as inline custom properties, each section tagged `data-section`, each node `data-node`, the nav with a
// `<details>` menu) and CSS with container queries, so the build's wrapping is tested without the editor's code.

import type { Site, SiteLink, SiteNode } from '@livesites/design/site';
import { esc } from '../html';
import type { RenderedPage } from '../types';

const TAG: Record<string, string> = { display: 'h1', h1: 'h1', h2: 'h2', h3: 'h3' };

function href(site: Site, link: SiteLink | undefined): string | null {
  if (!link) return null;
  if (link.kind === 'page') return site.pages.find((p) => p.id === link.pageId)?.route ?? null;
  if (link.kind === 'url') return link.url;
  if (link.kind === 'email') return `mailto:${link.email}`;
  return `#s-${link.sectionId}`;
}

function node(site: Site, n: SiteNode, pageId: string): string {
  const a = `class="n-${n.id}" data-node="${esc(n.id)}"`;
  const kids = (n.children ?? []).map((c) => node(site, c, pageId)).join('');
  switch (n.type) {
    case 'section':
    case 'stack':
      return `<div ${a}>${kids}</div>`;
    case 'text': {
      const tag = TAG[n.props.textStyle ?? 'body'] ?? 'p';
      return `<${tag} ${a}>${esc(n.props.text ?? '')}</${tag}>`;
    }
    case 'button':
    case 'link': {
      const h = href(site, n.props.link);
      return `<a ${a}${h ? ` href="${esc(h)}"` : ''}>${esc(n.props.text ?? '')}</a>`;
    }
    case 'image':
      return n.props.src
        ? `<img ${a} src="${esc(n.props.src)}" alt="${esc(n.props.alt ?? '')}">`
        : `<svg ${a} viewBox="0 0 4 3" role="img" aria-label="${esc(n.props.alt ?? '')}"><rect width="4" height="3"/></svg>`;
    case 'nav': {
      const links = site.pages
        .filter((p) => p.nav !== false && !p.route.includes('['))
        .map(
          (p) =>
            `<a href="${esc(p.route)}"${p.id === pageId ? ' aria-current="page"' : ''}>${esc(p.title)}</a>`,
        )
        .join('');
      return `<nav ${a} aria-label="Main"><div class="ls-nav-links">${links}</div><details class="ls-menu"><summary aria-label="Menu">=</summary><div>${links}</div></details></nav>`;
    }
    case 'field':
      return `<label ${a}>${esc(n.props.text ?? '')}<input type="${n.props.fieldKind === 'email' ? 'email' : 'text'}" name="${esc(n.id)}"></label>`;
    default:
      return `<span ${a}></span>`;
  }
}

export function fixtureRenderer(site: Site, pageId: string): RenderedPage {
  const page = site.pages.find((p) => p.id === pageId)!;
  const sections = [
    ...site.sections.filter((s) => s.pageId === '@header'),
    ...site.sections.filter((s) => s.pageId === pageId),
    ...site.sections.filter((s) => s.pageId === '@footer'),
  ];
  const body = sections
    .map(
      (s) =>
        `<section class="ls-section k-${s.kind}" id="s-${s.id}" data-section="${s.id}">${node(site, s.root, pageId)}</section>`,
    )
    .join('');
  const vars = Object.entries(site.theme.palette)
    .map(([k, v]) => `--ls-${k}:${v}`)
    .join(';');
  const css = [
    '.ls-site{container-type:inline-size;font-family:var(--ls-font-body)}',
    '/* sections */',
    ...sections.map((s) => `.n-${s.root.id}{padding:var(--ls-space,48px) 5%}`),
    '@container (max-width: 1023px){.ls-nav-links{gap:12px}}',
    '@container (max-width: 639px){.ls-nav-links{display:none}}',
  ].join('\n');
  return {
    html: `<div class="ls-site" style="${esc(vars)}">${body}</div>`,
    css,
    fonts: [site.theme.type.heading, site.theme.type.body],
    title: page.route === '/' ? site.settings.name : `${page.title} | ${site.settings.name}`,
    description: page.seo?.description ?? site.settings.description ?? '',
  };
}
