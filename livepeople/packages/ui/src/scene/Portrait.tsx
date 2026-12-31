// The app's pixel portraits: drawn from a file's id, never a photo. These four belong to the invented people in the art.

type Cast = 'priya' | 'owen' | 'ella' | 'tess';

// One letter a pixel: h hair, s skin, e eye, c cheek, t top, and a dot for the ground.
const LONG = [
  '..............',
  '....hhhhhh....',
  '...hhhhhhhh...',
  '..hhhhhhhhhh..',
  '..hhhsssshhh..',
  '..hhsssssshh..',
  '..hhsesseshh..',
  '..hhscsscshh..',
  '..hhssccsshh..',
  '..hhhsssshhh..',
  '..hhh.ss.hhh..',
  '..htttssttth..',
  '.tttttttttttt.',
  '.tttttttttttt.',
];
const SHORT = [
  '..............',
  '....hhhhhh....',
  '...hhhhhhhh...',
  '...hhhhhhhh...',
  '...hsssssshh..',
  '...ssssssss...',
  '...ssesses....',
  '...scssscs....',
  '...sssccss....',
  '....ssssss....',
  '.....ssss.....',
  '...ttsssstt...',
  '..tttttttttt..',
  '.tttttttttttt.',
];

const CAST: Record<Cast, { grid: readonly string[]; ground: string; ink: Record<string, string> }> =
  {
    priya: {
      grid: LONG,
      ground: '#fbea8c',
      ink: { h: '#2a1512', s: '#c98a5b', e: '#1c1210', c: '#9f3a38', t: '#0d9488' },
    },
    owen: {
      grid: SHORT,
      ground: '#dbeafe',
      ink: { h: '#7c4a21', s: '#f0c7a0', e: '#1c1210', c: '#c8755a', t: '#1d4ed8' },
    },
    ella: {
      grid: LONG,
      ground: '#e2e8f0',
      ink: { h: '#b98a3c', s: '#f3d2b3', e: '#1c1210', c: '#c8755a', t: '#475569' },
    },
    tess: {
      grid: SHORT,
      ground: '#e0e7ff',
      ink: { h: '#1f2937', s: '#8d5a3a', e: '#1c1210', c: '#7a2f2b', t: '#4338ca' },
    },
  };

export function Portrait({ who, className = '' }: { who: Cast; className?: string }) {
  const { grid, ground, ink } = CAST[who];
  return (
    <svg aria-hidden viewBox="0 0 14 14" shapeRendering="crispEdges" className={className}>
      <rect width={14} height={14} fill={ground} />
      {grid.flatMap((row, y) =>
        [...row].map((cell, x) =>
          ink[cell] ? (
            <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={ink[cell]} />
          ) : null,
        ),
      )}
    </svg>
  );
}
