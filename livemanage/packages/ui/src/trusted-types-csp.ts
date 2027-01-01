// The Trusted Types header the editor's pages send: only the policies they create (@liveworkspace/trusted-types).
import {
  INERT_PARSE_POLICY,
  MARKUP_POLICY,
  NEXTJS_POLICY,
  trustedTypesCsp,
} from '@liveworkspace/trusted-types/csp';

export const TRUSTED_TYPES_CSP = trustedTypesCsp([
  MARKUP_POLICY,
  INERT_PARSE_POLICY,
  NEXTJS_POLICY,
]);
