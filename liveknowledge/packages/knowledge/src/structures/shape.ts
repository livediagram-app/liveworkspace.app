// The shape of a knowledgebase structure (setup-structures.ts, docs/specs/030-knowledgebase/describe-to-set-up.md
// "The start screen"), shared by every group's module under structures/ and the entry that joins them.

/** One page of a structure's outline, with its subpages. */
export type StructurePage = {
  title: string;
  summary: string;
  headings: readonly string[];
  /** A short starter line under each heading, in the same order; a structure's first page has one under every heading
   *  (describe-to-set-up.md "Picking a structure"). Absent where the headings are left to write under. */
  lines?: readonly string[];
  pages: readonly StructurePage[];
  /** A line-art icon of the page icon picker (structures/looks.ts); absent for a page that has none. */
  icon?: string;
  /** A theme gradient cover, `theme-<name>`; absent for a page that has none. */
  cover?: string;
};

/** Who a structure is for: the start's rail group it sits in. */
export type StructureGroup =
  | 'team'
  | 'engineering'
  | 'product'
  | 'support'
  | 'operations'
  | 'community'
  | 'education'
  | 'personal';

export type SetupStructure = {
  id: string;
  name: string;
  line: string;
  group: StructureGroup;
  pages: readonly StructurePage[];
};

/** A page of an outline: its title, its one line, the headings its writing sits under and its subpages. */
export const p = (
  title: string,
  summary: string,
  headings: readonly string[] = [],
  pages: readonly StructurePage[] = [],
): StructurePage => ({ title, summary, headings, pages });

/** A structure's first page, the way in: each heading with the starter line written under it. */
export const way = (
  title: string,
  summary: string,
  sections: readonly (readonly [heading: string, line: string])[],
  pages: readonly StructurePage[] = [],
): StructurePage => ({
  ...p(
    title,
    summary,
    sections.map(([heading]) => heading),
    pages,
  ),
  lines: sections.map(([, line]) => line),
});
