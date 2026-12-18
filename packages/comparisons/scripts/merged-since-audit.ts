// Lists the pull requests merged since the README's "Last full audit" date, one per line, oldest first:
// `corepack pnpm --filter @liveworkspace/comparisons audit:merged [-R owner/repo]`. The content-loop's
// comparisons-faq action runs it, reads the user-visible features among them against each app's pages, and
// moves the README's date forward when it has covered them all (README.md "Keep pace with the product").
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { lastAuditDate, mergedSinceArgs } from '../src/audit.ts';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const date = lastAuditDate(readme);
if (!date) {
  console.error('README.md has no "Last full audit: YYYY-MM-DD" line.');
  process.exit(1);
}
const gh = process.env.GH_BIN ?? 'gh';
const out = execFileSync(gh, [...mergedSinceArgs(date), ...process.argv.slice(2)], {
  encoding: 'utf8',
});
const prs = JSON.parse(out) as { number: number; title: string; mergedAt: string }[];
prs.sort((a, b) => a.mergedAt.localeCompare(b.mergedAt));
console.log(`${prs.length} pull requests merged since ${date}:`);
for (const p of prs) console.log(`#${p.number} ${p.mergedAt.slice(0, 10)} ${p.title}`);
