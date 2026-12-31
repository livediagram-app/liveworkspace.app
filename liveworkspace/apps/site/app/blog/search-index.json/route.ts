import { blogSearchIndex } from '@/lib/blog/search-index';

// What both of the blog's searches read (liveworkspace/docs/specs/010-site/site.md "Searching the Blog"), written once at
// build time. public/_headers lets the apps read the exported file from their own addresses; the header here is the
// dev server's.
export const dynamic = 'force-static';

export function GET() {
  return Response.json(blogSearchIndex(), { headers: { 'Access-Control-Allow-Origin': '*' } });
}
