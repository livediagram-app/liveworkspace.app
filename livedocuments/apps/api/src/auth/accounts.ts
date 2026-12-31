import { createPersonIdentity } from '@liveworkspace/api-core/person-identity';
import { isApiTokenFormat, isWorkbenchSessionFormat } from '@livedocuments/api-schema';

// The token a browser sends, checked by @liveworkspace/api-core's person-identity.ts for this app's own audience
// (docs/specs/014-identity/auth-and-guest-access.md).

// This app's client at the accounts Worker, for the account API: one reading for every product
// (@liveworkspace/auth-client/api-tokens).
export { accountCredentials } from '@liveworkspace/auth-client/api-tokens';
export { accountsIssuer, type GuestIdentity } from '@liveworkspace/api-core/person-identity';

export const getPersonIdentity = createPersonIdentity({
  items: 'documents',
  resolvedElsewhere: (token) => isApiTokenFormat(token) || isWorkbenchSessionFormat(token),
});
