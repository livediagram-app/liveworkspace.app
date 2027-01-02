// The doors to the ready-made rules offered beside what they are about (docs/specs/013-workspace/automations.md
// "Offered where it helps"): each a chunk fetched as its place first shows one, never with the editor's first load
// (offers-lazy.test.ts).
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';

export const PublishOffers = lazyPanel('PublishOffers', () =>
  import('./PublishOffers').then((m) => m.PublishOffers),
);
export const FormOffers = lazyPanel('FormOffers', () =>
  import('./PlaceOffers').then((m) => m.FormOffers),
);
export const ConnectOffers = lazyPanel('ConnectOffers', () =>
  import('./PlaceOffers').then((m) => m.ConnectOffers),
);
export const DashboardOffers = lazyPanel('DashboardOffers', () =>
  import('./DashboardOffers').then((m) => m.DashboardOffers),
);
