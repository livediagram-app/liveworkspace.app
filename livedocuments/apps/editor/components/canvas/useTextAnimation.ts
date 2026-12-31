import { BRAND_RAMP } from '@livedocuments/ui';
import { createTextAnimation } from '@liveworkspace/workbench/components/canvas/useTextAnimation';
import { setAnimationClass } from '@liveworkspace/document-editor/lib/animation-classes';

// A label's Text animation, shared by the editors, in this one's brand and animation classes.
export const { textAnimationView, useTextAnimation, useLabelTextAnimation } = createTextAnimation({
  accent: BRAND_RAMP[500],
  setAnimationClass,
});
