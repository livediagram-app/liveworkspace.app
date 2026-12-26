import { firstCharacter } from '@liveworkspace/model-core/text-cut';

// A person as a round of colour and initials: their own colour when the app gave one, else one from their name.
const PALETTE = [
  '#4f46e5',
  '#db2777',
  '#059669',
  '#d97706',
  '#0284c7',
  '#7c3aed',
  '#be123c',
  '#0f766e',
];

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  const letters = Array.from(words[0]!);
  const last = words.length > 1 ? firstCharacter(words.at(-1)!) : (letters[1] ?? '');
  return `${letters[0]}${last}`.toUpperCase();
}

export function colourOf(name: string): string {
  let hash = 0;
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) | 0;
  return PALETTE[Math.abs(hash) % PALETTE.length] as string;
}

export function Avatar({
  name,
  colour,
  size = 24,
  ring,
}: {
  name: string;
  colour?: string | null;
  size?: number;
  ring?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(8, Math.round(size * 0.38)),
        background: colour || colourOf(name),
        boxShadow: ring ? `0 0 0 2px ${ring}` : undefined,
      }}
    >
      {initialsOf(name)}
    </span>
  );
}
