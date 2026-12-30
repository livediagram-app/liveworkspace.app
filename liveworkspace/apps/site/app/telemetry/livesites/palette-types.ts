import { nonThemePick } from '../_shared/look-feel-types';

// The Theme·Changed types that are not a theme pick, for its Themes chart and ranking
// (../_shared/look-feel-types.ts says why `Unknown` differs between the apps).
export const isNonThemePick = nonThemePick(false);
