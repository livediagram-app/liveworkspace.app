import { BRAND_RAMP } from '@livehuddle/ui';
import { createTextAnimation } from '@liveworkspace/workbench/components/canvas/useTextAnimation';
import { setAnimationClass } from '@/lib/animation-classes';

// A label's Text animation, shared by the editors, in this one's brand and animation classes.
export const { textAnimationView, useLabelTextAnimation } = createTextAnimation({
  accent: BRAND_RAMP[500],
  setAnimationClass,
});
