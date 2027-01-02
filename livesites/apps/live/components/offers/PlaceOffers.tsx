'use client';
// The ready-made rules offered under a Contact form's Where Answers Go and in Connect Content (docs/specs/013-workspace/
// automations.md "Offered where it helps"): what each can do next, once its own part is set up and working.
import { OfferRows } from './OfferRows';
import { useOffers } from './use-offers';

function PlaceOffers({ title, ids }: { title: string; ids: readonly string[] }) {
  const offers = useOffers();
  const shown = offers?.of(ids) ?? [];
  if (!offers || !shown.length) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-2 pt-1">
      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{title}</p>
      <OfferRows label={title} offers={shown} onOpen={offers.open} />
    </section>
  );
}

const AFTER_A_FORM = ['enquiry-follow', 'enquiry-person'];
const AFTER_CONNECTING = ['update-from-plan', 'share-news'];

export const FormOffers = () => <PlaceOffers title="More It Can Do" ids={AFTER_A_FORM} />;
export const ConnectOffers = () => <PlaceOffers title="More It Can Do" ids={AFTER_CONNECTING} />;
