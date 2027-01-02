// The page the background opens for a moment when the person signs out (background/kept.ts): the kept lists are in
// localStorage, which only a page can reach. It clears them as it loads, and the background closes it.
import { forgetCached } from '../shared/cached';

forgetCached();
