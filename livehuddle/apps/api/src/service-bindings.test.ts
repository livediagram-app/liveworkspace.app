import { describeServiceBindings } from '@liveworkspace/api-kit/testing/service-bindings-suite';
import { mediaClient } from './media';

// The suite every product's api runs, over this one's media client and bindings.
describeServiceBindings({
  mediaClient,
  wranglerToml: new URL('../wrangler.toml', import.meta.url).href,
});
