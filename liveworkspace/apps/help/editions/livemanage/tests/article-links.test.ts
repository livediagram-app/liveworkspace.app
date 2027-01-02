import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describeArticleLinks } from '@/lib/testing/article-links';

// The links inside the pages livemanage's help shows: every /help/... link lands on a real page, and every link into
// the product lands on a route of its editor app (lib/testing/article-links.ts).
const editorAppDir = fileURLToPath(
  new URL('../../../../../../livemanage/apps/editor/app', import.meta.url),
);

describeArticleLinks({
  editorAppDir,
  helpLinkFloor: 150,
  productLinkFloor: 5,
  editorBuilt: existsSync(`${editorAppDir}/new/page.tsx`),
});
