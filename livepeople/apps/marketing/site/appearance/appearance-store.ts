import { createAppearanceStore } from '@liveworkspace/ui/appearance-store';
import { APPEARANCE_STORAGE_KEY } from './appearance-storage';

export const APPEARANCE_STORE = createAppearanceStore(APPEARANCE_STORAGE_KEY);
