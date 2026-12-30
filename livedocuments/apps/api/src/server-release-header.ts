// The server release signal on every response (docs/specs/016-platform/new-version-prompt.md,
// docs/specs/016-platform/stale-builds.md): @liveworkspace/api-kit's, bound to this product's format and headers.
import { createServerRelease } from '@liveworkspace/api-kit/server-release';
import {
  BUILD_ID_HEADER,
  DOCUMENT_FORMAT,
  DOCUMENT_FORMAT_HEADER,
} from '@livedocuments/api-schema';

export const withServerRelease = createServerRelease({
  formatHeader: DOCUMENT_FORMAT_HEADER,
  format: DOCUMENT_FORMAT,
  buildHeader: BUILD_ID_HEADER,
});
