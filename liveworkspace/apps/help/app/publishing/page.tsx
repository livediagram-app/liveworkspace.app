import { featureLanding } from '@/lib/landings';

// The publishing landing in the build's scope (lib/landings.tsx).
const landing = featureLanding('publishing');

export const metadata = landing.metadata;
export default landing.Page;
