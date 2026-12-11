'use client';

// Needs Attention's figure tiles (docs/specs/030-knowledgebase/insights.md "The figure tiles"; Work Tracker 1703,
// 1704): three, each a button named by its words and its figure, that names what matters in three rows of one grammar
// (a name, a bar, a figure) and goes to its container on the page. A figure that asks for someone carries a small amber
// mark. On a phone a strip of the five counts takes their place.
import { useId, useState, type ReactNode } from 'react';
import type { KnowledgeOverviewResponse } from '@liveknowledge/api-schema';
import { HoverCard } from '@liveknowledge/ui';
import type { AttentionFilter } from '@/lib/knowledge-ask/dashboard-figures';
import {
  ATTENTION_KINDS,
  URGENT_KINDS,
  attentionKindTotal,
  type AttentionKind,
} from '@/lib/knowledge-ask/attention-kinds';
import { ConflictIcon, QuestionIcon, SuggestionIcon } from './insights-icons';
import {
  conflictRows,
  conflictsLine,
  conflictsSpoken,
  questionRows,
  questionsLine,
  questionsSpoken,
  suggestionsLine,
  suggestionsSpoken,
  waitBuckets,
} from '@/lib/knowledge-ask/tile-visuals';
import { ConflictTileRows, QuestionTileRows, TileEmpty, WaitTileRows } from './TileVisuals';
import { goToAttentionKind } from './NeedsAttention';

const TILE =
  'group relative flex min-h-[214px] w-full min-w-0 cursor-pointer flex-col rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-[border-color,box-shadow] duration-micro hover:border-slate-300 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600';
const count = (n: number) => n.toLocaleString('en');

const AMBER_DOT =
  'h-2 w-2 shrink-0 rounded-full bg-amber-500 ring-2 ring-amber-100 dark:ring-amber-500/25';

function Tile({
  icon,
  label,
  figure,
  line,
  hint,
  attention = false,
  onPress,
  children,
  spoken,
}: {
  icon: ReactNode;
  label: string;
  figure: string;
  line: string;
  // What pressing it does, in its hover card.
  hint: string;
  attention?: boolean;
  onPress: () => void;
  // At its foot: the tile's rows, said with the line by `spoken`.
  children: ReactNode;
  spoken?: string;
}) {
  const about = useId();
  return (
    <HoverCard title={label} description={hint} block>
      <button
        type="button"
        onClick={onPress}
        // Its name is its words and its figure; the line and its rows' words describe it.
        aria-label={`${label}: ${figure}${attention ? ', needs attention' : ''}`}
        aria-describedby={about}
        data-figure-tile={label}
        className={TILE}
      >
        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span aria-hidden className="text-slate-500 dark:text-slate-400 [&_svg]:size-3.5">
            {icon}
          </span>
          <span className="min-w-0 leading-4">{label}</span>
          {attention ? (
            <span aria-hidden data-attention="" className={`ml-auto ${AMBER_DOT}`} />
          ) : null}
        </span>
        <span className="mt-1.5 flex min-w-0 items-baseline gap-2">
          <span className="text-2xl font-semibold tabular-nums tracking-tight text-slate-900 dark:text-white">
            {figure}
          </span>
          <span
            id={about}
            className="min-w-0 truncate text-xs leading-4 text-slate-600 dark:text-slate-400"
          >
            {line}
            {spoken ? <span className="sr-only">. {spoken}</span> : null}
          </span>
        </span>
        {children}
      </button>
    </HoverCard>
  );
}

/** The phone's strip: the five counts in urgency order, each going to its container. */
function AttentionJumpStrip({
  overview,
  onGo,
}: {
  overview: KnowledgeOverviewResponse;
  onGo: (kind: AttentionKind) => void;
}) {
  return (
    <nav aria-label="Go to" data-attention-strip="" className="grid grid-cols-3 gap-2 sm:hidden">
      {ATTENTION_KINDS.map((words) => {
        const total = attentionKindTotal(overview, words.kind);
        const urgent = URGENT_KINDS.has(words.kind) && total > 0;
        return (
          <button
            key={words.kind}
            type="button"
            onClick={() => onGo(words.kind)}
            data-attention-jump={words.kind}
            className="flex min-h-11 min-w-0 cursor-pointer flex-col items-start rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition-colors duration-micro hover:border-slate-300 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600 dark:hover:bg-slate-800"
          >
            <span className="flex items-center gap-1.5">
              <span className="text-lg font-semibold tabular-nums leading-6 text-slate-900 dark:text-white">
                {count(total)}
              </span>
              {urgent ? <span aria-hidden className={AMBER_DOT} /> : null}
            </span>{' '}
            <span className="text-xs leading-4 text-slate-600 dark:text-slate-300">
              {words.short}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

export function AttentionTiles({
  overview,
  onShow,
}: {
  overview: KnowledgeOverviewResponse;
  // Going to a kind replaces the address's `show`.
  onShow: (show: AttentionFilter) => void;
}) {
  const go = (kind: AttentionKind) => goToAttentionKind(kind, onShow);
  // Read once when the band first draws: the waits and ages are in whole days, so a re-render needs no new clock.
  const [now] = useState(() => Date.now());
  const { questions, conflicts, suggestions } = overview;
  const asked = questionRows(questions);
  const pairs = conflictRows(conflicts, now);
  const buckets = waitBuckets(suggestions, now);
  return (
    <>
      <AttentionJumpStrip overview={overview} onGo={go} />
      <div
        role="group"
        aria-label="Needs Attention at a glance"
        className="hidden grid-cols-3 gap-3 sm:grid"
      >
        <Tile
          icon={<QuestionIcon />}
          label="Open Questions"
          figure={count(questions.length)}
          hint="Questions no page could answer. Goes to them below."
          attention={questions.length > 0}
          onPress={() => go('questions')}
          line={questionsLine(questions)}
          spoken={questionsSpoken(asked.rows, asked.more)}
        >
          {asked.rows.length === 0 ? (
            <TileEmpty
              kind="questions"
              words="Every question answered. Ask logs one when no page answers it."
            />
          ) : (
            <QuestionTileRows rows={asked.rows} most={asked.most} more={asked.more} />
          )}
        </Tile>
        <Tile
          icon={<ConflictIcon />}
          label="Pages That Disagree"
          figure={count(conflicts.length)}
          hint="Pairs of pages that state opposite facts. Goes to them below."
          attention={conflicts.length > 0}
          onPress={() => go('conflicts')}
          line={conflictsLine(conflicts, now)}
          spoken={conflictsSpoken(pairs.rows, pairs.more)}
        >
          {pairs.rows.length === 0 ? (
            <TileEmpty
              kind="conflicts"
              words="None found. Pages are compared when one is verified or saved."
            />
          ) : (
            <ConflictTileRows rows={pairs.rows} more={pairs.more} />
          )}
        </Tile>
        <Tile
          icon={<SuggestionIcon />}
          label="Suggested Edits"
          figure={count(suggestions.length)}
          hint="Agents' edits waiting to be accepted or dismissed. Goes to them below."
          attention={suggestions.length > 0}
          onPress={() => go('suggestions')}
          line={suggestionsLine(suggestions, now)}
          spoken={suggestionsSpoken(buckets)}
        >
          {suggestions.length === 0 ? (
            <TileEmpty
              kind="suggestions"
              words="None waiting. An agent that may suggest edits sends them here."
            />
          ) : (
            <WaitTileRows buckets={buckets} />
          )}
        </Tile>
      </div>
    </>
  );
}
