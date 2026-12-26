// How deep a list's items sit, read from how far in each is written (livedocuments/docs/specs/020-import-export/
// markdown-import.md): an item is at most one level deeper than the item it sits under, so a list that
// steps in twice at once (Markdown stepping 6 spaces, an article's item two levels in) nests one level there.
import { ARTICLE_LIST_MAX_LEVEL } from './article-flow';

export type ListNesting = {
  /** The level of the list's next item, written `indent` in; `first` is its level when nothing holds it. */
  level(indent: number, first: number): number;
  /** The list ended: the next item starts one. */
  reset(): void;
};

/** One list after another's levels; `gap` is how much further in an item sits to be under the one before it. */
export function listNesting(gap = 1): ListNesting {
  let open: { indent: number; level: number }[] = [];
  return {
    level(indent, first) {
      while (open.length > 0 && open[open.length - 1]!.indent > indent) open.pop();
      const over = open[open.length - 1];
      if (over && indent - over.indent < gap) return over.level;
      const level = Math.min(ARTICLE_LIST_MAX_LEVEL, over ? over.level + 1 : first);
      open.push({ indent, level });
      return level;
    },
    reset() {
      open = [];
    },
  };
}
