import { expect, it } from 'vitest';
import {
  BUILD_ID_HEADER,
  DOCUMENT_FORMAT,
  DOCUMENT_FORMAT_HEADER,
} from '@livedocuments/api-schema';
import { CORS_HEADERS } from './responses';
import { withServerRelease } from './server-release-header';

// @liveworkspace/api-kit tests the stamp itself; this api's own headers carry it, and a page elsewhere may read them.
it("stamps this api's format and build headers, exposed to cross-origin callers", () => {
  const { headers } = withServerRelease(new Response(null), 'abc123');
  expect(headers.get(DOCUMENT_FORMAT_HEADER)).toBe(String(DOCUMENT_FORMAT));
  expect(headers.get(BUILD_ID_HEADER)).toBe('abc123');
  expect(CORS_HEADERS['Access-Control-Expose-Headers']).toContain(DOCUMENT_FORMAT_HEADER);
  expect(CORS_HEADERS['Access-Control-Expose-Headers']).toContain(BUILD_ID_HEADER);
});
