import { fileURLToPath } from 'node:url';
import { describeArticleLinks } from '@/lib/testing/article-links';

// The links inside the pages livesites's help shows: every /help/... link lands on a real page, and every link into
// the product lands on a route of its live app (lib/testing/article-links.ts).
describeArticleLinks({
  editorAppDir: fileURLToPath(
    new URL('../../../../../../livesites/apps/live/app', import.meta.url),
  ),
  helpLinkFloor: 150,
});
