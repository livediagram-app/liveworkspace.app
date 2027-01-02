// A sound's waveform as its card draws it (liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens"):
// decoration from its name, the same each time. The file is never read for it.

const LOW = 14;
const HIGH = 80;

/** `count` heights in pixels, 14 to 80. */
export function waveOf(name: string, count: number): number[] {
  let seed = 2166136261;
  for (let i = 0; i < name.length; i++) seed = Math.imul(seed ^ name.charCodeAt(i), 16777619);
  const next = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9;
    return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296;
  };
  const phase = next() * 6;
  return Array.from({ length: count }, (_, i) => {
    // Speech comes in swells: a slow wave, with each bar its own height inside it.
    const swell = 0.55 + 0.45 * Math.sin(phase + i * 0.55);
    return Math.round(LOW + (HIGH - LOW) * swell * (0.35 + 0.65 * next()));
  });
}
