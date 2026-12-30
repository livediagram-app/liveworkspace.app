import { createStoryBeat } from '@liveworkspace/marketing-site/components/StoryBeat';
import { CATEGORY_ICONS } from '@/components/category-icons';
import { FeatureScene } from '@/components/FeatureScene';
import { sectionHighlights } from '@/lib/landing-content';

/** One beat of the landing page's story, with this product's glyphs, highlights and scenes. */
export const StoryBeat = createStoryBeat(CATEGORY_ICONS, sectionHighlights, FeatureScene);
