import { describeItemNaming } from '@/lib/testing/item-naming';

// What livesites makes is a site (livesites/docs/specs/003-system-architecture/domain-language.md), never a document, in
// its help too: the words livesites's help shows, checked by the shared rule (lib/testing/item-naming.ts), as
// livesites/packages/design's design-naming guard checks the livesites tree.
describeItemNaming({ item: 'site' });
