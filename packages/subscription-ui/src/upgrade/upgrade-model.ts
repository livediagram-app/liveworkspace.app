// What can be done about Pro for the space chosen (subscription.md "Billing": only a space's admins may subscribe it or
// manage its billing). Plain data from the person's own subscription, so the dialogs only draw it.
import type { MeResponse, OwnerScope } from '@liveworkspace/subscription';
import { askPayer, mayManageBilling } from '../payer/payer-copy';
import type { Space } from '../spaces';

export type UpgradeAction =
  /** Start a checkout for this owner. */
  | { kind: 'checkout'; owner: OwnerScope; label: string }
  /** Already subscribed, and this person may manage it. */
  | { kind: 'portal'; owner: OwnerScope; label: string }
  /** Its organisation pays for it: billing is on that organisation's page. */
  | { kind: 'organisation'; organisationId: string; label: string }
  /** One of its members: only an admin may subscribe it. */
  | { kind: 'ask_admin'; owner: OwnerScope; label: string }
  /** Nobody is signed in. */
  | { kind: 'sign_in'; label: string }
  /** Nothing to press: the reason is said beside the button. */
  | { kind: 'none'; label: string; reason: string };

export const UPGRADE_LABEL = 'Upgrade to Pro';

export function upgradeAction(
  me: MeResponse | null,
  signedOut: boolean,
  space: Space | null,
  unread = false,
): UpgradeAction {
  if (signedOut) return { kind: 'sign_in', label: 'Sign In to Upgrade' };
  if (!me || !space)
    return {
      kind: 'none',
      label: UPGRADE_LABEL,
      reason: unread ? 'Your subscription could not be loaded' : 'Checking your subscription',
    };
  const { owner, admin } = space;
  if (space.summary.tier === 'free')
    return admin
      ? { kind: 'checkout', owner, label: UPGRADE_LABEL }
      : { kind: 'ask_admin', owner, label: 'Ask an Admin' };
  if (admin && space.paidBy)
    return { kind: 'organisation', organisationId: space.paidBy, label: 'Manage Billing' };
  if (mayManageBilling(space.summary, admin))
    return { kind: 'portal', owner, label: 'Manage Billing' };
  const { payer } = space.summary;
  // Somebody else's card pays (subscription.md "Whose card pays"): an admin may add their own once theirs is to stop.
  if (admin && payer?.addCard && space.summary.state === 'cancelling')
    return { kind: 'checkout', owner, label: 'Add a Card' };
  return {
    kind: 'none',
    label: UPGRADE_LABEL,
    reason:
      admin && payer && !payer.left
        ? askPayer(payer, space.name)
        : `${space.name} is already on Pro`,
  };
}
