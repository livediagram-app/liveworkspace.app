// The pictures an agent writes by address (liveknowledge/docs/specs/024-agents/knowledgebase-for-agents.md "Pictures in
// a page's Markdown"; livedocuments/docs/specs/024-agents/pages-for-agents.md "Pictures in an article's Markdown"):
// (`file`: the one written to, whose space's gallery takes them) before a tool that writes Markdown (liveknowledge's create_page, write_page and suggest_edit, livedocuments'
// write_article, and their CLI commands) sends it, each `![alt](https://...)` outside code is fetched into the
// caller's gallery through upload_image's own SSRF-safe fetch and upload (upload.ts), and its gallery id written in
// its place.
// The api then places gallery ids alone. One URL is fetched once a call, one at a time, so at most one picture's bytes
// are held; a URL that fails refuses the call, naming it.
import type { ApiClient } from '@liveworkspace/api-client';
import {
  isPictureUrlSrc,
  markdownPictures,
  withPictureSources,
} from '@liveworkspace/article/article-markdown-pictures';
import { VerbRefusal } from '../define';
import { addImage } from './upload';

// How the pictures are uploaded: as which tool, the gallery's tools in words, what draws an SVG, and the fetch's own
// options (a test's resolver and fetch; the SSRF rules are fetchImageUrl's, never these).
type UploadOptions = Pick<
  Parameters<typeof addImage>[2],
  'source' | 'words' | 'fetch' | 'file' | 'svg'
>;

/** The most picture URLs one call fetches. */
export const PICTURE_URLS_MAX = 20;

/** The Markdown with each picture URL outside code replaced by its picture's gallery id, uploaded as `options.source`. */
export async function withPictureUrlsUploaded(
  api: ApiClient,
  markdown: string,
  options: UploadOptions,
): Promise<string> {
  if (!markdown.includes('![')) return markdown;
  const urls = [...new Set(markdownPictures(markdown, isPictureUrlSrc).map((p) => p.src))];
  if (urls.length === 0) return markdown;
  if (urls.length > PICTURE_URLS_MAX)
    throw new VerbRefusal({
      status: 400,
      code: 'too_many_picture_urls',
      message: `The Markdown names ${urls.length} picture URLs; one call fetches at most ${PICTURE_URLS_MAX}.`,
      hint: 'write it in parts (append the rest), or upload_image the pictures first and write their ids',
    });
  const ids = new Map<string, string>();
  for (const url of urls) {
    try {
      ids.set(url, (await addImage(api, { url }, options)).id);
    } catch (err) {
      // A refusal of the fetch names the URL already; one of the bytes (not a picture, too large) says which.
      if (err instanceof VerbRefusal && !err.message.includes(url))
        throw new VerbRefusal({
          status: err.status,
          code: err.code,
          message: `The picture at ${JSON.stringify(url)} was not placed: ${err.message}`,
          hint: err.hint,
        });
      throw err;
    }
  }
  return withPictureSources(markdown, isPictureUrlSrc, (src) => ids.get(src)!);
}
