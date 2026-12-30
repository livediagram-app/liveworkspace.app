// The shared retired patterns, and the test of one a tab may hold.
import { retired } from '@liveworkspace/design-model/retired-patterns';

export * from '@liveworkspace/design-model/retired-patterns';

/** Whether a value is a background pattern this product offers (a retired one is not). */
export const isBackgroundPattern = retired.isOffered;
