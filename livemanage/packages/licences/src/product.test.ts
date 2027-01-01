import { describeLicenceTables } from '@liveworkspace/licences/product-checks';

import { LICENCES } from './product.ts';

// This product's licence tables, through @liveworkspace/licences' checks: every app in apps/ is listed, the
// tables name only texts in the shared pool, each override and embedded work is sound, and each app's declared
// dependencies come out of the real install with a licence and its text. The assets are the emitted names (as
// the bundlers write them) the embedded works must cover.
describeLicenceTables(LICENCES, {
  embeddedAssets: [['7237d9cf55f177702066a28a4dde1e4c7e8ab576-Inter-Regular.ttf', ['inter']]],
});
