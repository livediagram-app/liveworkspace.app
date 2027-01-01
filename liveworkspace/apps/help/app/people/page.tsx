import { featureLanding } from '@/lib/landings';

// The people landing in the build's scope (lib/landings.tsx).
const landing = featureLanding('people');

export const metadata = landing.metadata;
export default landing.Page;
