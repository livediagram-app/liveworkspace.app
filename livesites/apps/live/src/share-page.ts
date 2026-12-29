// The share page's head (docs/specs/013-workspace/share-link-previews.md), liveworkspace's for every app
// (@liveworkspace/media createSharePage, liveworkspace/docs/specs/006-media/previews.md "The share page's head"):
// `/design/shared?s=<code>` is the same static shell as every site, so for a link whose preview may name its site
// the head is rewritten to carry its name and share card. Only livesites's words are here.

import { createSharePage } from '@liveworkspace/media';

// What a named preview says under the site's name.
export const SHARE_PITCH =
  'Open it in livesites: every page of a site at Desktop, Tablet and Phone, made together and published.';

// A site no one has named yet (UNTITLED_DESIGN_NAME in @livesites/templates, spelt out here so the Worker does not
// bundle the template catalogue).
export const UNTITLED_SITE = 'Untitled site';

export const { isSharePagePath, sharePage } = createSharePage({
  app: 'livesites',
  pagePath: /^\/(?:design|diagram)\/shared\/?$/,
  untitled: UNTITLED_SITE,
  pitch: SHARE_PITCH,
});
