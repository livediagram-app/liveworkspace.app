import { ImageResponse } from 'next/og';
import { blogCardParams, blogCardFor, renderBlogCard } from '@/lib/blog/card';

// One share card per blog page, at /blog/og/<card>.png (liveworkspace/docs/specs/010-site/site.md "The Blog",
// Search): the platform's branded card with the page's own headline. Pre-rendered at build time for the static
// export; nothing renders at request time.
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return blogCardParams();
}

export async function GET(_request: Request, { params }: { params: Promise<{ card: string }> }) {
  const card = blogCardFor((await params).card);
  if (!card) return new Response('Not found', { status: 404 });
  return new ImageResponse(renderBlogCard(card), { width: 1200, height: 630 });
}
