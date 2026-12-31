import { BRAND_RAMP } from '@livediagram/ui';
import { createTextAnimation } from '@liveworkspace/workbench/components/canvas/useTextAnimation';
import { setAnimationClass } from '@/lib/animation-classes';

// A label's Text animation, shared by the editors, in this one's brand and animation classes.
export const { textAnimationView, useTextAnimation, useLabelTextAnimation } = createTextAnimation({
  accent: BRAND_RAMP[500],
  setAnimationClass,
});
