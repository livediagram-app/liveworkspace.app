import { markedStretches } from '@/lib/marked-stretches';

/** A line with the words searched for marked. */
export function Marked({ text, words }: { text: string; words: readonly string[] }) {
  return (
    <>
      {markedStretches(text, words).map((s, i) =>
        s.hit ? (
          <mark
            key={i}
            className="rounded-[3px] bg-amber-100 px-px text-inherit dark:bg-amber-400/25 dark:text-white"
          >
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}
