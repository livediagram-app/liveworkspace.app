// Pictures for tests of what a file keeps of another (coarse-picture.ts): one it may keep, and ones it may not.

/** A PNG of 16 x 9 pixels. */
export const COARSE_PICTURE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAJCAIAAAC0SDtlAAAAFElEQVR4nGM4gQPY4AAMoxoGhQYAisfbYWW7zjsAAAAASUVORK5CYII=';

/** Another, of 12 x 9 pixels. */
export const OTHER_COARSE_PICTURE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAJCAIAAACJ2loDAAAAEUlEQVR4nGOIIgIwjCoiShEAGwdx6Q8TAQ8AAAAASUVORK5CYII=';

/** A PNG of 48 x 27 pixels: small, and still a picture of something. */
export const SHARP_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAbCAIAAAC1C5slAAAALklEQVR4nO3OMQ0AAAgDsAnDf5CFiR0crYJmS6YkQkJCQkJCQkJCQkJCQkKvQwcUabbKiV5rxQAAAABJRU5ErkJggg==';

/** A webp as a browser made them, with a run of characters a test can look for anywhere in what was sent. */
export const SHARP_MARK = 'U2hhcnBQaWN0dXJl';
export const SHARP_PICTURE = `data:image/webp;base64,UklGR${SHARP_MARK.repeat(1_000)}AA==`;
