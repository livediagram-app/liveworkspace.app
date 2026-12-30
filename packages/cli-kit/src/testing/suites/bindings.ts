// cli-kit's credentials as a suite is handed them (facts.ts), for a product: what its commands read and write.
import * as kit from '../../credentials';
import type { CliProduct } from '../../product';
import type { FakeIo } from '../fake-io';
import type { CliSuiteFacts } from './facts';

export const credentialsOf = (product: CliProduct): CliSuiteFacts<FakeIo>['credentials'] => ({
  storeCredential: (io, profile, details, token, log) =>
    kit.storeCredential(io, product, profile, details, token, log),
  forgetCredential: (io, profile) => kit.forgetCredential(io, product, profile),
  storedCredential: (io, profile) => kit.storedCredential(io, product, profile),
  resolveCredential: (io, profile) => kit.resolveCredential(io, product, profile),
});
