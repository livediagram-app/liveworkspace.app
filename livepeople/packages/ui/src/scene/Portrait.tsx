// The app's portraits: initials on the colour of the person's file, until they have a photo. These four belong to the invented
// people in the art.

type Cast = 'priya' | 'owen' | 'ella' | 'tess';

const CAST: Record<Cast, { initials: string; ground: string; ink: string }> = {
  priya: { initials: 'PN', ground: '#f5c518', ink: '#2a1f00' },
  owen: { initials: 'OP', ground: '#1e3a8a', ink: '#ffffff' },
  ella: { initials: 'EN', ground: '#374151', ink: '#ffffff' },
  tess: { initials: 'TM', ground: '#14532d', ink: '#ffffff' },
};

export function Portrait({ who, className = '' }: { who: Cast; className?: string }) {
  const { initials, ground, ink } = CAST[who];
  return (
    <svg aria-hidden viewBox="0 0 14 14" className={className}>
      <rect width={14} height={14} fill={ground} />
      <text
        x={7}
        y={9}
        textAnchor="middle"
        fontSize={5.6}
        fontWeight={700}
        fontFamily="inherit"
        fill={ink}
      >
        {initials}
      </text>
    </svg>
  );
}
