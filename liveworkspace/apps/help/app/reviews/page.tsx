import { featureLanding } from '@/lib/landings';

// The reviews landing in the build's scope (lib/landings.tsx).
const landing = featureLanding('reviews');

export const metadata = landing.metadata;
export default landing.Page;
