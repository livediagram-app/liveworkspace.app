// The design format number (docs/specs/016-platform/new-version-prompt.md): the version of the
// stored site shapes. The editor is built with it and the api serves it, from this one
// definition. Bump it only when an older editor can no longer read what the server now serves.
//   2: packed stroke points (docs/specs/006-site/stroke-points.md).
export const SITE_FORMAT = 2;

// Every api response carries the server's number in this header.
export const SITE_FORMAT_HEADER = 'X-Livesites-Format';

// Reading the number off the wire is liveworkspace's.
export { parseDocumentFormat as parseSiteFormat } from '@liveworkspace/api-schema/document-format';
