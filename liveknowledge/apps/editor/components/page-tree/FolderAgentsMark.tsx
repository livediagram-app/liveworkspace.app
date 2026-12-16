'use client';

// The agents at work beneath a closed page, on its row (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The
// page tree"; Work Tracker 1883): the first agent's face, as the page it is on would show it (the agent mark in its
// owner's colour), and "+N" for the rest. Hovering it names who and where; that sentence is its accessible name.
import { Tooltip } from '@liveknowledge/ui';
import { ParticipantAvatar } from '@/components/primitives/ParticipantAvatar';
import type { Participant } from '@/lib/identity';
import type { AgentsBeneath } from '@/lib/knowledge/agents-beneath';

export function FolderAgentsMark({ beneath }: { beneath: AgentsBeneath<Participant> }) {
  const [first] = beneath.agents;
  if (!first) return null;
  const rest = beneath.agents.length - 1;
  return (
    <Tooltip label={beneath.label}>
      <span
        role="img"
        aria-label={beneath.label}
        data-folder-agents={beneath.agents.length}
        className="presence-arrive relative ml-2 inline-flex shrink-0 items-center"
      >
        <ParticipantAvatar participant={first} size={16} />
        {rest > 0 ? (
          <span
            aria-hidden
            className="ml-0.5 text-[11px] font-semibold leading-none tabular-nums text-slate-600 dark:text-slate-300"
          >
            +{rest}
          </span>
        ) : null}
      </span>
    </Tooltip>
  );
}
