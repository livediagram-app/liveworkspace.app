// What the commands over one of a product's items need to call it (each product's docs/specs/015-api/blueprints/cli.md):
// `wait`, `watch`, `pull`, `push`, `export` and the pull file's own views are one copy here, and each CLI's `item.ts`
// names its item for them.

import type { CliProduct } from '../product';

export type CliItem = {
  product: CliProduct;
  // The api's name for one, and for its collection: `{ <noun> }` answers, `/<collection>/<id>`, `<cli> <noun> view`.
  noun: string;
  collection: string;
  // How a sentence names one, where a product's people call it something else than its api does (a plan).
  word: string;
  // The verbs' positional that names one: the input's key, and `<arg>` in a hint.
  arg: string;
};

export const cliItem = (
  product: CliProduct,
  noun: string,
  collection: string,
  names: { word: string; arg: string },
): CliItem => ({ product, noun, collection, ...names });

// A verb's input: the item's reference sits under the product's own key (`doc`, `project`, `site`).
export type ItemInput = Record<string, unknown>;

export const refOf = (item: CliItem, input: ItemInput): string => input[item.arg] as string;

// An item's own route, and the item in its answer.
export const itemPath = (item: CliItem, id: string) =>
  `/${item.collection}/${encodeURIComponent(id)}`;

export const tabPathOf = (item: CliItem, id: string, tabId: string) =>
  `${itemPath(item, id)}/tabs/${encodeURIComponent(tabId)}`;

export const quoted = (text: string) => JSON.stringify(text);

// A tab as an item's answer lists it.
export type TabRow = { id: string; name: string; orderIndex: number; folder?: string | null };
export type ItemAnswer = { id: string; name: string; tabs: TabRow[] };

type JsonApi = { json: <T>(path: string) => Promise<T> };

export const readItem = async <Answer extends ItemAnswer>(
  item: CliItem,
  api: JsonApi,
  id: string,
): Promise<Answer> => (await api.json<Record<string, Answer>>(itemPath(item, id)))[item.noun]!;

export const inOrder = <T extends { orderIndex: number }>(tabs: readonly T[]): T[] =>
  [...tabs].sort((a, b) => a.orderIndex - b.orderIndex);
