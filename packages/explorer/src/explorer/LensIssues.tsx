'use client';

// The lens's reported words, one line each, under the toolbar row the chips share with the controls
// (liveplanner/docs/specs/013-workspace/explorer-filters.md "The chip row"). In the first load: a few lines that read
// what the parsing (also in the first load) reported, so the list's header draws them without the chips' chunk.

import { issueMessage, type LensIssue } from '../lens';
import type { Words } from '../words';

export function LensIssues({ issues, words }: { issues: readonly LensIssue[]; words: Words }) {
  if (issues.length === 0) return null;
  return (
    <ul
      data-lens-issues=""
      className="mt-2 flex flex-col gap-0.5 text-xs text-amber-800 dark:text-amber-200"
    >
      {issues.map((issue) => (
        <li key={`${issue.reason}:${issue.start}`}>{issueMessage(issue, words)}</li>
      ))}
    </ul>
  );
}
