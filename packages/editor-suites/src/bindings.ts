// What the suites every editor runs are handed by a product: its own modules and test kits, typed by what a suite reads
// of them.

/** A product's function as a suite calls it: checked both ways round (as a method's parameters are), so a product's own
 *  narrower parameter types bind to it. */
export type Bound<A extends unknown[], R> = { call(this: void, ...args: A): R }['call'];

/** A stored element, as the suites build one and read one back: the product's own fields are its own. */
export type TestElement = { id: string; type: string; [field: string]: unknown };

/** A stored tab, as the suites build one and read one back. */
export type TestTab = {
  id: string;
  name: string;
  elements: TestElement[];
  folder?: string;
  [field: string]: unknown;
};

/** The product's word for its item, as its code names props after it (`documentId`, `designId`). */
export type ItemNoun = { noun: 'design' | 'document' | 'project' };

/** `document` as `Document`, for the names a product makes with it (`apiLoadDocument`). */
export const nounCapitalised = (noun: string): string => noun[0]!.toUpperCase() + noun.slice(1);
