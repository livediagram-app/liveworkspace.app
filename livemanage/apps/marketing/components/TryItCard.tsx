import { ctaHref } from '@livemanage/api-schema';
import { MoodLine } from '@livemanage/ui/scene/mood-line';

// The card that closes the FAQ and the comparison pages, on gold with dark text. `art` fills a card that sits among
// taller ones.
export function TryItCard({
  title,
  body,
  source,
  art = false,
  className = '',
}: {
  title: string;
  body: string;
  source: 'Faq.Card' | 'Compare.Card';
  art?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative flex flex-col items-start justify-between overflow-hidden rounded-2xl bg-[#f5c518] p-6 text-[#2a1f00] ${className}`}
    >
      {art ? (
        <div aria-hidden className="relative -mx-6 -mt-6 mb-4 min-h-32 w-[calc(100%+3rem)] flex-1">
          <MoodLine tone="ink" faces={[2, 5]} className="absolute inset-x-0 top-5 h-24" />
        </div>
      ) : null}
      <div className="relative">
        <p className={art ? 'text-xl font-semibold tracking-tight' : 'font-semibold'}>{title}</p>
        <p className="mt-1 text-sm">{body}</p>
      </div>
      <a
        href={ctaHref('/new', source)}
        className="relative mt-5 inline-flex items-center justify-center rounded-md bg-[#2a1f00] px-5 py-2.5 text-sm font-medium text-[#fdf5c4] shadow-sm transition hover:bg-[#4a3500] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2a1f00]"
      >
        Add a Person
      </a>
    </div>
  );
}
