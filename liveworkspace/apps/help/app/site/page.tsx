import { featureLanding } from '@/lib/landings';

// The site landing in the build's scope (lib/landings.tsx).
const landing = featureLanding('site');

export const metadata = landing.metadata;
export default landing.Page;
