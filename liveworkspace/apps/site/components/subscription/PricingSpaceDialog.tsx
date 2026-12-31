'use client';

// Choose a Space (liveworkspace/docs/specs/019-subscription/subscription.md "The pricing page"): what Get Pro opens,
// signed in. My Work and every space the person is in, one choice each with what it would pay or where it stands, the
// one button for the space chosen, and Create a New Space. Loaded only when Get Pro is pressed.

import { useEffect, useId, useRef } from 'react';
import { TeamTile } from '@liveworkspace/account-menu/team-tile';
import { lucidePlus } from '@liveworkspace/icons/lucide';
import type { MeResponse, OwnerScope, PriceList } from '@liveworkspace/subscription';
import {
  memberPrice,
  membersTotal,
  payerNotice,
  ProBadge,
  ProHelp,
  spaceLine,
  upgradeAction,
  type Space,
} from '@liveworkspace/subscription-ui';
import { TermsConsent } from '@liveworkspace/subscription-ui/terms-consent';
import { Button, Dialog, DialogFooter, lucideGlyph, Spinner } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { pricingSpaceHeroArt } from './PricingSpaceHeroArt';

const PlusIcon = lucideGlyph(lucidePlus, 16);

export default function PricingSpaceDialog({
  me,
  spaces,
  prices,
  space,
  onPick,
  onCreate,
  busy,
  error,
  onLeave,
  onOrganisation,
  onAskAdmin,
  onClose,
}: {
  me: MeResponse;
  /** My Work, then every other space. */
  spaces: readonly Space[];
  prices: PriceList | null;
  /** The space chosen: My Work, or the first the person can subscribe once that has Pro, until they pick another. */
  space: Space | null;
  onPick: (owner: OwnerScope) => void;
  /** Create a New Space: the Explorer's New Space dialog in this one's place. */
  onCreate: () => void;
  /** The owner whose checkout or portal is on its way. */
  busy: OwnerScope | null;
  /** Why the last checkout or portal did not open. */
  error: string | null;
  onLeave: (owner: OwnerScope, how: 'checkout' | 'portal') => void;
  /** Its organisation pays for the space: on to that organisation's billing. */
  onOrganisation: (organisationId: string) => void;
  onAskAdmin: (owner: OwnerScope) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const lineId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  // Someone in many spaces sees the one it opened on, wherever it stands in the list. Where the dialog put focus on
  // another of them (its first control), focus goes to that one too, so a keyboard starts on the space chosen. Never
  // onto a choice from elsewhere: on a touch screen the dialog itself holds focus.
  useEffect(() => {
    const list = listRef.current;
    const chosen = list?.querySelector<HTMLInputElement>('input:checked');
    if (!chosen) return;
    if (list?.contains(document.activeElement)) chosen.focus({ preventScroll: true });
    chosen.closest('li')?.scrollIntoView?.({ block: 'nearest' });
  }, []);
  const action = upgradeAction(me, false, space);
  // On Pro already, so its checkout is for another card (subscription.md "Whose card pays").
  const paid = space && space.summary.tier !== 'free' ? space.summary : null;
  const leaving = busy !== null;
  // What the button does for the space chosen; null where nothing can be done (said in the line over the footer).
  const press =
    action.kind === 'checkout' || action.kind === 'portal'
      ? () => onLeave(action.owner, action.kind)
      : action.kind === 'organisation'
        ? () => onOrganisation(action.organisationId)
        : action.kind === 'ask_admin'
          ? () => onAskAdmin(action.owner)
          : null;
  // The line over the footer: why nothing can be pressed, else what the button does.
  const line =
    action.kind === 'none'
      ? `${action.reason}.`
      : action.kind === 'checkout' && paid
        ? (payerNotice(paid)?.body ?? '')
        : action.kind === 'checkout'
          ? `${prices ? `${memberPrice(prices)} for each member, monthly. ` : ''}The price changes as people join or leave.`
          : action.kind === 'portal'
            ? 'Change payment or cancel in Manage Billing. The price follows the space’s members.'
            : action.kind === 'organisation'
              ? 'Its organisation pays for it, with its other spaces.'
              : 'Only an admin can subscribe the space: ask them, and they see it in Settings.';
  const label =
    action.kind === 'checkout' && !paid
      ? space && prices
        ? `Get Pro for ${membersTotal(prices, space.members)} a Month`
        : 'Get Pro'
      : action.label;

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="md" closeOnEscape={!leaving}>
      <HeroDialogHeader
        art={pricingSpaceHeroArt}
        titleId={titleId}
        title="Choose a Space"
        subtitle="Pro covers one space, and everyone in it."
        help={<ProHelp />}
        onClose={onClose}
      />
      <fieldset
        className="m-0 flex min-h-0 min-w-0 flex-col gap-3 border-0 px-6 pt-5 pb-4"
        aria-describedby={lineId}
      >
        <legend className="float-left p-0 text-[13px] font-semibold text-slate-800 dark:text-slate-100">
          Your Spaces
        </legend>
        <ul
          ref={listRef}
          data-space-choices={spaces.length}
          className="clear-left m-0 flex max-h-[min(20rem,45dvh)] list-none flex-col gap-2 overflow-y-auto p-0.5"
        >
          {spaces.map((candidate) => (
            <li key={candidate.owner}>
              <SpaceChoice
                space={candidate}
                line={spaceLine(candidate, prices)}
                chosen={candidate.owner === space?.owner}
                disabled={leaving}
                onPick={onPick}
              />
            </li>
          ))}
        </ul>
      </fieldset>
      <div className="flex flex-col gap-3 px-6 pb-4">
        {error ? (
          <Callout tone="error" role="alert" size="md">
            {error}
          </Callout>
        ) : null}
        <p
          id={lineId}
          data-space-action={action.kind}
          className="m-0 min-h-[1lh] text-xs leading-normal text-slate-500 dark:text-slate-400"
        >
          {line}
        </p>
        {/* What the button agrees to, while it goes to the checkout (subscription.md "The terms before payment"). */}
        {action.kind === 'checkout' ? <TermsConsent /> : null}
      </div>
      <DialogFooter>
        <Button
          variant="ghost"
          className="mr-auto whitespace-nowrap"
          aria-label="Create a New Space"
          aria-haspopup="dialog"
          disabled={leaving}
          onClick={onCreate}
        >
          <PlusIcon />
          {/* A phone's sheet keeps each label on one line: the shorter name, and its close button stands for Cancel. */}
          <span className="sm:hidden">New Space</span>
          <span className="hidden sm:inline">Create a New Space</span>
        </Button>
        <Button variant="ghost" className="max-sm:hidden" disabled={leaving} onClick={onClose}>
          Cancel
        </Button>
        <Button
          className="whitespace-nowrap"
          disabled={!press || (leaving && busy !== space?.owner)}
          busy={!!space && busy === space.owner}
          aria-haspopup={action.kind === 'ask_admin' ? 'dialog' : undefined}
          onClick={press ?? undefined}
        >
          {space && busy === space.owner ? <Spinner /> : null}
          {label}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/** One space as a choice: a radio the whole row selects, its tile, name, line, and its Pro badge once subscribed. */
function SpaceChoice({
  space,
  line,
  chosen,
  disabled,
  onPick,
}: {
  space: Space;
  line: string;
  chosen: boolean;
  disabled: boolean;
  onPick: (owner: OwnerScope) => void;
}) {
  const inputId = useId();
  return (
    <label
      htmlFor={inputId}
      data-space-choice={space.teamId ?? 'mine'}
      className={`flex min-h-14 items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors motion-reduce:transition-none ${
        disabled ? 'cursor-default opacity-70' : 'cursor-pointer'
      } has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-700 ${
        chosen
          ? 'border-brand-600 bg-brand-50/70 dark:border-brand-300 dark:bg-brand-300/10'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:bg-slate-800/60'
      }`}
    >
      <input
        id={inputId}
        type="radio"
        name="pricing-space"
        value={space.owner}
        checked={chosen}
        disabled={disabled}
        onChange={() => onPick(space.owner)}
        className="peer size-4 shrink-0 cursor-pointer accent-brand-700 outline-none disabled:cursor-default dark:accent-brand-300"
      />
      <TeamTile name={space.name} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
          <bdi className="min-w-0 truncate">{space.name}</bdi>
          {space.summary.tier === 'free' ? null : (
            <ProBadge form="solid" size="sm" label={`${space.name} Is on Pro`} />
          )}
        </span>
        <span className="text-xs leading-normal text-slate-500 dark:text-slate-400">{line}</span>
      </span>
    </label>
  );
}
