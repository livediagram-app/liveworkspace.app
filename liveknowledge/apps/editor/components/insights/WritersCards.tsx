'use client';

// Top Contributors and Pages With One Writer (docs/specs/030-knowledgebase/insights.md "Top Contributors and Pages With
// One Writer", Work Tracker 1700): who writes the knowledgebase, a row each with a bar of their pages in the Reads tones
// (people dark, agents light, an agent with its person's avatar and the AI sparkle), and the pages only one person has
// written, the longest untouched first, each opening its page. Every role sees both; nothing here changes anything.
import type {
  KnowledgeOneWriterPage,
  KnowledgePersonShown,
  KnowledgeWriter,
} from '@liveknowledge/api-schema';
import { CompactEmptyState } from '@liveknowledge/ui';
import { AiWriterMark } from '@liveworkspace/ui/ai-writer-mark';
import { Disc } from '@/components/knowledge/PageHealthCard';
import {
  editedAgoText,
  lastEditText,
  writerName,
  writerSpoken,
} from '@/lib/knowledge-ask/writing-words';
import {
  AgentIcon,
  ContributorsIcon,
  NoneIcon,
  OneWriterIcon,
  RowChevronIcon,
} from './insights-icons';
import { INSIGHTS_MUTED, InsightsSection } from './InsightsSection';
import { AGENT_BG, PEOPLE_BG } from './ReadsSparkline';
import { useShowAll } from './useShowAll';

/** How many one-writer pages show before Show All. */
export const ONE_WRITER_SHOWN = 6;

const KEY_DOT = 'h-2 w-2 shrink-0 rounded-[2px]';

/** A writer's avatar: a person's disc; an agent's person's disc with the sparkle at its corner, or the agent glyph. */
function WriterAvatar({ writer }: { writer: KnowledgeWriter }) {
  const agent = writer.agent !== undefined;
  if (agent && !writer.person)
    return (
      <span
        aria-hidden
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-brand-300 dark:bg-slate-800 [&_svg]:size-3.5"
      >
        <AgentIcon />
      </span>
    );
  return (
    <span className="relative flex shrink-0">
      <Disc name={writer.person?.name} color={writer.person?.color} size="size-7" />
      {agent ? (
        <span className="absolute -bottom-1 -right-1">
          <AiWriterMark words={`An AI agent acting for ${writer.person?.name ?? 'someone'}`} />
        </span>
      ) : null}
    </span>
  );
}

export function TopContributorsCard({
  writers,
  now,
}: {
  writers: readonly KnowledgeWriter[];
  now: number;
}) {
  const most = Math.max(1, ...writers.map((writer) => writer.pages));
  return (
    <InsightsSection
      id="ai-writers"
      title="Top Contributors"
      icon={<ContributorsIcon />}
      about="Who wrote the most pages in the last 90 days, people and their agents apart."
    >
      {writers.length === 0 ? (
        <CompactEmptyState
          icon={<ContributorsIcon />}
          title="No Writers Yet"
          description="Whoever creates or edits a page in the next 90 days shows here, people and agents alike."
        />
      ) : (
        <>
          <ol className="-mx-2 flex flex-col">
            {writers.map((writer, at) => {
              const { strong, quiet } = writerName(writer);
              const agent = writer.agent !== undefined;
              return (
                <li
                  key={`${writer.agent ?? ''}:${writer.person?.name ?? ''}:${at}`}
                  data-writer={agent ? 'agent' : 'person'}
                  className="flex min-w-0 items-center gap-3 rounded-lg px-2 py-2"
                >
                  {/* Said whole; the row's pieces are its picture. */}
                  <span className="sr-only">{writerSpoken(writer, now)}</span>
                  <span aria-hidden className="flex shrink-0">
                    <WriterAvatar writer={writer} />
                  </span>
                  <div aria-hidden className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex min-w-0 items-baseline gap-2.5 text-[13.5px] leading-[18px]">
                      <span className="min-w-0 truncate">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {strong}
                        </span>
                        {quiet ? (
                          <span className="text-slate-600 dark:text-slate-400">{quiet}</span>
                        ) : null}
                      </span>
                      <span className="ml-auto shrink-0 text-[12.5px] tabular-nums text-slate-700 dark:text-slate-200">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {writer.pages.toLocaleString('en')}
                        </span>{' '}
                        {writer.pages === 1 ? 'page' : 'pages'}
                      </span>
                    </div>
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                      <span className="block h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <span
                          data-writer-bar={writer.pages}
                          className={`block h-full rounded-full ${agent ? AGENT_BG : PEOPLE_BG}`}
                          style={{ width: `${(writer.pages / most) * 100}%`, minWidth: 2 }}
                        />
                      </span>
                      <span className={`whitespace-nowrap text-[11.5px] ${INSIGHTS_MUTED}`}>
                        {lastEditText(writer.lastAt, now)}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
          <p aria-hidden className={`mt-3 flex items-center gap-3 text-[11.5px] ${INSIGHTS_MUTED}`}>
            <span className="flex items-center gap-1.5">
              <span className={`${KEY_DOT} ${PEOPLE_BG}`} />
              People
            </span>
            <span className="flex items-center gap-1.5">
              <span className={`${KEY_DOT} ${AGENT_BG}`} />
              Agents
            </span>
          </p>
        </>
      )}
    </InsightsSection>
  );
}

const ROW =
  'group flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors duration-micro hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 phone:min-h-11 dark:hover:bg-slate-800/60';

function WriterLine({ writer }: { writer: KnowledgePersonShown | undefined }) {
  const name = writer?.name || 'Former Member';
  return (
    <span className={`flex min-w-0 items-center gap-1.5 text-xs ${INSIGHTS_MUTED}`}>
      <Disc name={writer?.name} color={writer?.color} size="size-4" />
      <span className="truncate">{name}</span>
    </span>
  );
}

export function OneWriterCard({
  pages,
  now,
  onOpenPage,
}: {
  pages: readonly KnowledgeOneWriterPage[];
  now: number;
  onOpenPage: (tab: string) => void;
}) {
  const { shown, toggle } = useShowAll(pages, ONE_WRITER_SHOWN);
  return (
    <InsightsSection
      id="ai-one-writer"
      title="Pages With One Writer"
      icon={<OneWriterIcon />}
      about="Pages only one person has written, the longest untouched first. Agents’ writes do not count as a second writer."
    >
      {pages.length === 0 ? (
        <div
          data-one-writer-none=""
          className="flex items-start gap-2.5 rounded-xl bg-brand-50 p-3.5 dark:bg-brand-500/15"
        >
          <span aria-hidden className="mt-0.5 flex text-brand-700 dark:text-brand-300">
            <NoneIcon />
          </span>
          <span>
            <span className="block text-sm font-semibold text-slate-900 dark:text-white">
              Every Page Has Two Writers or More
            </span>
            <span className={`mt-0.5 block text-[13px] leading-5 ${INSIGHTS_MUTED}`}>
              A page only one person has written shows here, so someone else can learn it before
              they are away.
            </span>
          </span>
        </div>
      ) : (
        <>
          <ol className="-mx-2 flex flex-col">
            {shown.map((page) => (
              <li key={page.tab} data-one-writer={page.tab}>
                <button type="button" onClick={() => onOpenPage(page.tab)} className={ROW}>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-[13.5px] font-medium text-slate-900 underline-offset-2 group-hover:underline dark:text-slate-100">
                      {page.title || 'Untitled Page'}
                    </span>
                    <WriterLine writer={page.writer} />
                  </span>
                  <span className={`shrink-0 whitespace-nowrap text-xs ${INSIGHTS_MUTED}`}>
                    {editedAgoText(page.lastAt, now)}
                  </span>
                  <span
                    aria-hidden
                    className="flex shrink-0 text-slate-400 transition-transform duration-micro group-hover:translate-x-0.5 motion-reduce:transition-none"
                  >
                    <RowChevronIcon />
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {toggle}
          <p className={`mt-3 text-xs leading-5 ${INSIGHTS_MUTED}`}>
            Writers are kept from when this knowledgebase began noting them, so an older page may
            have had others.
          </p>
        </>
      )}
    </InsightsSection>
  );
}
