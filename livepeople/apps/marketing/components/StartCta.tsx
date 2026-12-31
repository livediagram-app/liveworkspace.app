import { ctaHref } from '@livepeople/api-schema';
import { ClosingCta } from '@liveworkspace/marketing-site/components/ClosingCta';

/** The band every feature page and the landing page end on. */
export function StartCta({ surface }: { surface: 'Home' | 'Feature' }) {
  return (
    <ClosingCta
      id="get-started"
      titleId="get-started-title"
      brand={{
        tone: 'gold',
        eyebrow: 'Before your next catchup',
        checks: ['Free to start', 'Open source', 'Private to you'],
      }}
      title="Start with one person"
      lead="Type a name and write down the last conversation you remember. The next one starts from there."
      primary={{ href: ctaHref('/new', `${surface}.Closing`), label: 'Add a Person' }}
      secondary={{ href: '/features', label: 'See Every Feature' }}
    />
  );
}
