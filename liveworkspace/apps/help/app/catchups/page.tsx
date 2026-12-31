import { featureLanding } from '@/lib/landings';

// The catchups landing in the build's scope (lib/landings.tsx).
const landing = featureLanding('catchups');

export const metadata = landing.metadata;
export default landing.Page;
