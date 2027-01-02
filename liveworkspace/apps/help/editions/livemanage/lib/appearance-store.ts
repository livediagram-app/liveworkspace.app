import { createAppearanceStore } from '@liveworkspace/ui/appearance-store';
import { APPEARANCE_STORAGE_KEY } from '../site-facts';

// livemanage's Appearance store, under its own key. Not a `'use client'` module, like each app's.
export const APPEARANCE_STORE = createAppearanceStore(APPEARANCE_STORAGE_KEY);
