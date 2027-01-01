'use client';

// A space's billing for an admin whose card doesn't pay (subscription.md "What the other admins may do"): the plan, the
// people and the cost, and cancelling it or paying instead. Whoever pays has Stripe's own page, with their card, address
// and invoices, which is never opened from here.
import { useId, useState, type ReactNode } from 'react';
import { formatPrice, TIER_NAMES, type Currency } from '@liveworkspace/subscription';
import { Button, Dialog, DialogFooter, Spinner, usePageRestore } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { ConfirmDialog } from '@liveworkspace/ui/confirm-dialog';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { upgradeHeroArt } from '@liveworkspace/ui/dialog-hero-art/upgrade';
import { formatDay } from '../price';
import { ProHelp } from '../ProHelp';
import { useSubscriptionHost } from '../provider/hooks';
import { TermsConsent } from '../TermsConsent';
import { billingErrorMessage } from '../upgrade/billing-errors';
import { cancelQuestion, payInstead, type Paid } from './payer-copy';
import { ADD_CARD_LABEL } from './PayerNotice';

export type BilledPaid = Paid & {
  seats: number;
  amount: number | null;
  currency: Currency | null;
  graceEnds?: number | null;
};

export function BillingDialog({
  owner,
  name,
  paid,
  organisation = false,
  onClose,
  onCancelled,
}: {
  owner: Parameters<NonNullable<ReturnType<typeof useSubscriptionHost>>['cancel']>[0];
  /** The space's or the organisation's. */
  name: string;
  paid: BilledPaid;
  organisation?: boolean;
  onClose: () => void;
  /** Cancelled: for a page that reads what is paid for by itself. */
  onCancelled?: () => void;
}) {
  const host = useSubscriptionHost();
  const titleId = useId();
  const [busy, setBusy] = useState<'cancel' | 'checkout' | null>(null);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Back from the checkout brings the page as it was left (busy-buttons.md).
  usePageRestore(() => setBusy(null));
  const { payer } = paid;
  if (!host || !payer) return null;
  const pro = TIER_NAMES[paid.tier];
  const act = (kind: 'cancel' | 'checkout', then?: () => void) => {
    setBusy(kind);
    setError(null);
    host[kind](owner).then(then, (failure: unknown) => {
      setBusy(null);
      setError(billingErrorMessage(failure));
    });
  };
  const ends = paid.state === 'past_due' ? paid.graceEnds : paid.periodEnd;
  const question = cancelQuestion(paid, name);
  return (
    <>
      <Dialog open onClose={onClose} titleId={titleId} closeOnEscape={busy === null}>
        <HeroDialogHeader
          art={upgradeHeroArt}
          titleId={titleId}
          title={`Billing for ${name}`}
          help={<ProHelp />}
          onClose={onClose}
        />
        <div data-billing-dialog="" className="flex flex-col gap-4 px-6 py-4">
          <dl className="m-0 flex flex-col divide-y divide-slate-100 text-sm dark:divide-slate-800">
            <Fact label="Plan">{pro}</Fact>
            <Fact label="People">{paid.seats}</Fact>
            {paid.amount !== null && paid.currency ? (
              <Fact label="Cost">{`${formatPrice(paid.amount, paid.currency)} a month`}</Fact>
            ) : null}
            {ends ? (
              <Fact label={paid.state === 'active' ? 'Renews' : 'Ends'}>{formatDay(ends)}</Fact>
            ) : null}
            <Fact label="Paid By">
              <bdi>{payer.name ?? 'Another admin'}</bdi>
            </Fact>
          </dl>
          {payer.addCard ? (
            <div className="flex flex-col gap-1 text-xs leading-normal text-slate-600 dark:text-slate-300">
              <p className="m-0">
                <bdi>{payInstead(payer)}</bdi>
              </p>
              <TermsConsent className="" admins={organisation ? 'organisation' : 'space'} />
            </div>
          ) : null}
          {error ? (
            <Callout tone="error" role="alert" size="md">
              {error}
            </Callout>
          ) : null}
        </div>
        <DialogFooter>
          {payer.cancel ? (
            <Button
              variant="secondary"
              busy={busy === 'cancel'}
              disabled={busy === 'checkout'}
              onClick={() => setAsking(true)}
            >
              {busy === 'cancel' ? <Spinner /> : null}
              {`Cancel ${pro}`}
            </Button>
          ) : null}
          {payer.addCard ? (
            <Button
              busy={busy === 'checkout'}
              disabled={busy === 'cancel'}
              onClick={() => act('checkout')}
            >
              {busy === 'checkout' ? <Spinner /> : null}
              {ADD_CARD_LABEL}
            </Button>
          ) : null}
        </DialogFooter>
      </Dialog>
      <ConfirmDialog
        open={asking}
        title={question.title}
        message={question.message}
        confirmLabel={`Cancel ${pro}`}
        cancelLabel={`Keep ${pro}`}
        focusCancel
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          act('cancel', () => {
            onCancelled?.();
            onClose();
          });
        }}
      />
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="m-0 min-w-0 truncate font-medium tabular-nums text-slate-900 dark:text-slate-100">
        {children}
      </dd>
    </div>
  );
}
