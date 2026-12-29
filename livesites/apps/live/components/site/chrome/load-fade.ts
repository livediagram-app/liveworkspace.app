// What waits on the site's load comes in at once, never in pieces (docs/specs/004-interface-design/site-editor.md
// "Opening a site moves nothing"): held unseen, keeping its layout so it measures where it will stand, then faded in.
// Under reduced motion it shows at once.

/** How long what waited on the load takes to fade in, ms. */
export const LOAD_FADE_MS = 150;

const FADE = 'transition-opacity duration-150 ease-out motion-reduce:transition-none';

/** The classes for something held until `ready`: unseen (and out of reach of the pointer) until then, then faded in. */
export function loadFade(ready: boolean): string {
  return ready ? FADE : `${FADE} invisible opacity-0`;
}
