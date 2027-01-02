// The billing dialog's own chunk: a space's page and Settings draw its button, and few press it.
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';

export const BillingDialog = lazyPanel('billing-dialog', () =>
  import('./BillingDialog').then((m) => m.BillingDialog),
);
