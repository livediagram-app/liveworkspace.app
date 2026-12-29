import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Footer } from './Footer';

vi.mock('@liveworkspace/subscription-ui/flag', () => ({ proOn: () => false }));

// The footer's Platform list (liveworkspace/docs/specs/010-site/site.md "The Blog", In the header and footer): the
// Blog after Community, here and on an app's address in full.
const platform = (html: string) => {
  const column = html.slice(html.indexOf('>Platform<'), html.indexOf('>Developers<'));
  return [...column.matchAll(/href="([^"]+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]]);
};

describe('the footer’s Platform list', () => {
  it('lists the Blog after Community', () => {
    expect(platform(renderToStaticMarkup(<Footer />))).toEqual([
      ['/organisations', 'Organisations'],
      ['/compare', 'Comparison'],
      ['/community', 'Community'],
      ['/blog', 'Blog'],
      ['/help', 'Help'],
      ['/status', 'Status'],
      ['/telemetry', 'Telemetry'],
    ]);
  });

  it('leads to liveworkspace.app’s blog from an app’s address', () => {
    const links = platform(renderToStaticMarkup(<Footer base="https://www.liveworkspace.app" />));
    expect(links).toContainEqual(['https://www.liveworkspace.app/blog', 'Blog']);
  });
});
