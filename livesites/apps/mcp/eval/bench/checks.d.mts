// Types for checks.mjs: the snapshot is what the tools answered, read as the site view prints it.

export type Word = string | RegExp;
export interface Snapshot {
  sites: { id: string; name?: string; missing?: boolean; view?: string; pages?: string[] }[];
  gallery?: { id: string; name: string }[];
}
export interface Page {
  siteId: string;
  n: number;
  id: string;
  route: string;
  title: string;
  sections: { id: string; variant: string }[];
}
export interface Reasoned {
  pass: boolean;
  detail: string | null;
}
export interface CheckContext {
  snap: Snapshot;
  run: { finalText?: string; [key: string]: unknown };
}
export type CheckResult = boolean | { pass: boolean; detail?: string | null };
export interface CheckOutcome {
  name: string;
  pass: boolean;
  detail: string | null;
}

export declare function atLeast(n: number, have: number, what: string): Reasoned;
export declare function mentionsAll(snap: Snapshot, words: Word[]): Reasoned;
export declare function pagesOf(snap: Snapshot): Page[];
export declare function placedPictures(snap: Snapshot): Set<string>;
export declare function runChecks(
  task: { checks?: readonly (readonly [string, (ctx: CheckContext) => CheckResult])[] },
  ctx: CheckContext,
): CheckOutcome[];
