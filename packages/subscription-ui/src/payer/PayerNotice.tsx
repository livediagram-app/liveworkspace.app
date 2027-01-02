'use client';

// The notice an admin reads when somebody else's card paid (subscription.md "Whose card pays"): that they left or
// cancelled, the day Pro ends, and Add a Card with what that agrees to; or that their payment failed. One component,
// where a space's plan is shown and on an organisation's Billing tab.
import { Button, Spinner } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { TermsConsent } from '../TermsConsent';
import { payerNotice, type Paid } from './payer-copy';

export const ADD_CARD_LABEL = 'Add a Card';

export function PayerNotice({
  paid,
  graceEnds,
  organisation = false,
  name,
  inList = false,
  busy,
  onAddCard,
}: {
  paid: Paid;
  graceEnds?: number | null;
  /** Whether it is an organisation's own billing rather than a space's. */
  organisation?: boolean;
  /** The space's or the organisation's name, so the button names it in a list of spaces. */
  name: string;
  /** In a list of spaces, where the title names its own. */
  inList?: boolean;
  busy: boolean;
  /** Opens the checkout. Null where nothing can be bought here. */
  onAddCard: (() => void) | null;
}) {
  const words = payerNotice(paid, graceEnds, organisation);
  if (!words) return null;
  const add = paid.payer?.addCard === true && onAddCard !== null;
  return (
    <Callout
      tone={words.tone}
      size="md"
      role="status"
      title={inList ? `${name}: ${words.title}` : words.title}
    >
      <div data-payer-notice={paid.state ?? ''} className="flex flex-col gap-2">
        {/* The words beside the button, which drops under them where the notice is narrow. */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="min-w-0 flex-1 basis-56">
            <bdi>{words.body}</bdi>
          </span>
          {add ? (
            <Button
              size="xs"
              className="relative touch-target shrink-0"
              aria-label={`${ADD_CARD_LABEL}: ${name}`}
              busy={busy}
              onClick={onAddCard}
            >
              {busy ? <Spinner /> : null}
              {ADD_CARD_LABEL}
            </Button>
          ) : null}
        </div>
        {/* What the button agrees to, before the checkout (subscription.md "The terms before payment"). */}
        {add ? <TermsConsent admins={organisation ? 'organisation' : 'space'} /> : null}
      </div>
    </Callout>
  );
}
