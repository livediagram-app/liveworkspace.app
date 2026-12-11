'use client';

// One connection in Connected Agents (docs/specs/030-knowledgebase/insights.md "Connected agents"): its name,
// how it connects, when it was last seen, what it may do here as chips (its role's scopes read through AI Editing,
// the one control of what agents change, Work Tracker 1542) and its reads. Nothing on the card changes it. It names the
// person its token acts for, "Claude Code for Thomas" with their avatar on the agent's icon and the AI sparkle, as a
// page's Created and Updated name an agent's writes (Work Tracker 1697); with no person kept, the agent's name alone.
import type { ReactNode } from 'react';
import type { KnowledgeAgent, KnowledgeAiEditing } from '@liveknowledge/api-schema';
import { agentForPerson } from '@liveworkspace/ui/agent-for-person';
import { AiWriterMark } from '@liveworkspace/ui/ai-writer-mark';
import { Disc } from '@/components/knowledge/PageHealthCard';
import {
  agentAbilityChips,
  agentDoor,
  lastSeenText,
  readsText,
  type AgentDoor,
} from '@/lib/knowledge-ask/overview-words';
import { AgentIcon, CliIcon, McpIcon, TokenIcon } from './insights-icons';
import { INSIGHTS_CHIP, INSIGHTS_MUTED } from './InsightsSection';

const DOOR_ICON: Record<AgentDoor, ReactNode> = {
  mcp: <McpIcon />,
  cli: <CliIcon />,
  token: <TokenIcon />,
  named: <AgentIcon />,
};
// A page it read most: a small chip that opens the page.
const PAGE_LINK =
  'block max-w-full cursor-pointer truncate rounded-md bg-slate-100 px-2 py-0.5 text-left text-xs text-slate-800 transition-colors hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 phone:min-h-11 phone:py-2 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700';
export function AgentCard({
  agent,
  level,
  now,
  onOpenPage,
}: {
  agent: KnowledgeAgent;
  // The knowledgebase's AI Editing, live: the chips follow a change of it at once.
  level: KnowledgeAiEditing;
  now: number;
  onOpenPage: (tab: string) => void;
}) {
  const { door, how } = agentDoor(agent);
  const { person } = agent;
  return (
    <li
      data-agent={agent.name}
      data-agent-person={person ? '' : undefined}
      className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-700"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-brand-300 dark:bg-slate-800"
        >
          {DOOR_ICON[door]}
          {/* Whose agent it is: their avatar on the agent's corner. */}
          {person ? (
            <span className="absolute -bottom-1.5 -right-1.5">
              <Disc name={person.name} color={person.color} size="size-5" />
            </span>
          ) : null}
        </span>
        <div className="min-w-0 flex-1">
          {/* Whose it is must show whole ("Claude Code for Priya Shah"): the name wraps to two lines, never cut. */}
          <p className="flex min-w-0 items-start gap-1.5">
            <span className="line-clamp-2 min-w-0 break-words text-sm font-semibold text-slate-900 dark:text-white">
              {agentForPerson(agent.name, person?.name)}
            </span>
            {person ? (
              // Centred on the first line of the name (20px line, 16px mark).
              <span className="mt-0.5 flex shrink-0">
                <AiWriterMark words={`An AI agent acting for ${person.name}`} />
              </span>
            ) : null}
          </p>
          <p className={`line-clamp-2 text-xs ${INSIGHTS_MUTED}`}>{how}</p>
          {/* Connected, then when it was last seen, on one line under how it connects. */}
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-emerald-800 dark:text-emerald-300">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Connected</span>
            </span>
            {agent.lastSeenAt ? (
              <>
                <span aria-hidden className={INSIGHTS_MUTED}>
                  ·
                </span>
                <span className={INSIGHTS_MUTED}>{lastSeenText(agent.lastSeenAt, now)}</span>
              </>
            ) : null}
          </p>
        </div>
      </div>
      <ul aria-label="What it may do" className="mt-3 flex flex-wrap gap-1.5">
        {agentAbilityChips(agent, level).map((scope) => (
          <li key={scope} className={INSIGHTS_CHIP}>
            {scope}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] font-medium text-slate-900 dark:text-slate-100">
        {readsText(agent.readsThisWeek)}
      </p>
      {agent.topPages.length > 0 ? (
        <ol className="mt-1.5 flex flex-wrap gap-1.5" aria-label="The pages it read most">
          {agent.topPages.slice(0, 3).map((page) => (
            <li key={page.tab} className="min-w-0 max-w-full">
              <button type="button" onClick={() => onOpenPage(page.tab)} className={PAGE_LINK}>
                {page.title || 'Untitled Page'}
              </button>
            </li>
          ))}
        </ol>
      ) : null}
    </li>
  );
}
