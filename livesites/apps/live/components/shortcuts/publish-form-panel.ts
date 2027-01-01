// The Publish panel's form for a rule, in a chunk of its own: it loads as the arrow beside Publish is reached, so
// someone who only publishes by hand never fetches it.
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';

export const PublishTimeForm = lazyPanel('PublishTimeForm', () =>
  import('./PublishTimeForm').then((m) => m.PublishTimeForm),
);
