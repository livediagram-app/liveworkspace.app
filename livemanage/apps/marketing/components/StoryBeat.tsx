import { createStoryBeat } from '@liveworkspace/marketing-site/components/StoryBeat';
import { CATEGORY_ICONS } from '@/components/category-icons';
import { FeatureScene } from '@/components/scene/FeatureScene';
import { sectionHighlights } from '@/lib/landing-content';

export const StoryBeat = createStoryBeat(CATEGORY_ICONS, sectionHighlights, FeatureScene);
