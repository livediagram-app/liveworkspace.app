// A page's saved writing as the public site shows it (docs/specs/030-knowledgebase/publishing.md "What goes public",
// blueprint P11 to P13 and P22): the platform's one article writer, `articleHtml` in @liveworkspace/article, which
// livesites's posts and docs pages draw with too. This module keeps the names liveknowledge's publishing reads.
export {
  articleHtml as publishedWriting,
  describe,
  escapeHtml,
  joinLines,
  PUBLISHED_DESCRIPTION_MAX,
  whollyItalic,
  type PageHref,
  type PublishedWriting,
  type ZoneFigure,
} from '@liveworkspace/article/article-html';
