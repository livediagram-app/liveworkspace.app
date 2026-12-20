import { describeItemNaming } from '@/lib/testing/item-naming';

// What livesite makes is a site (livesite/docs/specs/003-system-architecture/domain-language.md), never a document, in
// its help too: the words livesite's help shows, checked by the shared rule (lib/testing/item-naming.ts), as
// livesite/packages/design's design-naming guard checks the livesite tree.
describeItemNaming({ item: 'site' });
