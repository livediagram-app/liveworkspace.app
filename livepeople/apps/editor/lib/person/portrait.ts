// A small pixel portrait for a file, always the same for the same id. It says nothing about the person: it is drawn from the
// file's random id alone, never from a name, so it can't guess at anyone.
const SKIN = ['#f3cfae', '#e2ab80', '#c98a5b', '#a66a40', '#7c4a2b', '#5a3420'];
const HAIR = ['#2b1a17', '#4a2c1a', '#7a4a22', '#b9853c', '#8c8f96', '#8a3b1e', '#1d2330'];
const TOP = ['#0d9488', '#4338ca', '#b45309', '#be3a34', '#0369a1', '#4d7c0f', '#475569'];
const GROUND = ['#fde68a', '#bae6fd', '#d9f99d', '#fed7aa', '#ddd6fe', '#a7f3d0', '#e2e8f0'];

const SIZE = 14;
export type Pixel = { x: number; y: number; w: number; h: number; fill: string };

/** A steady stream of numbers from an id (FNV-1a, then xorshift). */
function numbersFrom(id: string): (below: number) => number {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let x = h >>> 0 || 1;
  return (below) => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) % below;
  };
}

export function portraitOf(id: string): { ground: string; pixels: Pixel[] } {
  const next = numbersFrom(id);
  const pick = <T>(from: readonly T[]) => from[next(from.length)]!;
  const [skin, hair, top, ground] = [pick(SKIN), pick(HAIR), pick(TOP), pick(GROUND)];
  const cut = next(5);
  const glasses = next(4) === 0;
  const smile = next(3);
  const eye = '#1f1512';
  const cheek = 'rgb(200 60 50 / 0.45)';
  const box = (x: number, y: number, w: number, h: number, fill: string): Pixel => ({
    x,
    y,
    w,
    h,
    fill,
  });
  const pixels: Pixel[] = [
    // Long hair falls behind the shoulders.
    ...(cut === 0 ? [box(2, 3, 10, 9, hair)] : []),
    ...(cut === 1 ? [box(3, 3, 8, 6, hair)] : []),
    box(1, 12, 12, 2, top),
    box(3, 11, 8, 1, top),
    box(6, 10, 2, 2, skin),
    box(4, 3, 6, 7, skin),
    box(4, 2, 6, 2, hair),
  ];
  if (cut <= 1) pixels.push(box(3, 1, 8, 2, hair), box(3, 3, 1, 3, hair), box(10, 3, 1, 3, hair));
  if (cut === 2) pixels.push(box(3, 2, 1, 3, hair), box(10, 2, 1, 3, hair), box(5, 1, 5, 1, hair));
  if (cut === 3) pixels.push(box(3, 2, 8, 1, hair), box(5, 0, 4, 2, hair));
  if (cut === 4) pixels.push(box(3, 1, 2, 3, hair), box(6, 0, 2, 2, hair), box(9, 1, 2, 3, hair));
  pixels.push(box(5, 5, 1, 1, eye), box(8, 5, 1, 1, eye));
  if (glasses)
    pixels.push(
      box(4, 5, 1, 1, '#0f172a66'),
      box(6, 5, 2, 1, '#0f172a66'),
      box(9, 5, 1, 1, '#0f172a66'),
    );
  pixels.push(box(4, 7, 1, 1, cheek), box(9, 7, 1, 1, cheek));
  pixels.push(
    smile === 0 ? box(6, 8, 2, 1, '#a33d33') : box(5, 8, smile === 1 ? 4 : 3, 1, '#a33d33'),
  );
  return { ground, pixels };
}

export const PORTRAIT_SIZE = SIZE;
