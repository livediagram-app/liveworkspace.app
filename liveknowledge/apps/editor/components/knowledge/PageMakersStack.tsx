'use client';

// Who made the page, in the top row's left while it is read (docs/specs/030-knowledgebase/page-surface.md "Who made
// the page"; owner, 2026-11-21: "the avatars of everybody who has created or edited that page, creator first, then all
// the editors, hovering the avatar shows their name"): discs side by side in Page Health's order (owner 2026-11-22: not stacked) (the first writer
// first), a person by their initials on their presence colour, as their cursor and avatar wear it in every app (Work
// Tracker 1497: their own where Page Health's read brought it, else the one Automatic picks from their name), an agent
// as a sparkle on its owner's colour (Work Tracker 1888), so whose agent it is reads without a hover; an agent whose
// owner nobody here can name keeps the brand tint. Hovering or focusing one
// names them. Edit mode gives the row to the formatting controls, so it shows only while reading.
import type { HTMLAttributes } from 'react';
import { GUEST_DISC_TINT, GUEST_NAME, isGuestName } from './guest-disc';
import type { PageAuthorStamp } from '@liveknowledge/api-schema';
import { IDENTITY_FILL, Tooltip, identityVars } from '@liveknowledge/ui';
import { presenceColourOf } from '@liveworkspace/settings/presence';
import { agentForPerson } from '@liveworkspace/ui/agent-for-person';
import { initialsOf } from '@/lib/identity';
import { AgentsIcon, MakerPersonIcon } from './knowledge-icons';
import { useKnowledgePeople, usePageKnowledge } from './usePageKnowledge';

/** How many discs stand in the row; the rest are counted in a last "+N" disc. */
export const STACK_MAX = 6;

export type Maker = {
  key: string;
  name: string;
  ai: boolean;
  role: string;
  /** A person's presence colour, an agent's its owner's; absent for a guest and an agent nobody here can name. */
  color?: string;
};

/** The discs' people, named and coloured: the first is the creator, the rest edited it. A person nobody here can name
 *  is a Guest. `colors` holds each person's own colour by id, as Page Health's read brings them. */
export function makersOf(
  editors: readonly PageAuthorStamp[],
  nameOf: (id: string | undefined) => string | undefined,
  colors: Readonly<Record<string, string>> = {},
): Maker[] {
  const met = new Map<string, number>();
  return editors.map((s, i) => {
    const ai = s.kind === 'ai';
    const owner = nameOf(s.by);
    // An agent names the person it wrote for: "Claude for Priya Shah" (verification.md "An agent acting for a person").
    const name = ai ? agentForPerson(s.agent, owner, 'An Agent') : (owner ?? GUEST_NAME);
    // A person's colour from their name, an agent's from its owner's, so the two read as one person's.
    const colourOf = ai ? owner : isGuestName(name) ? undefined : name;
    // Two people's agents of one name are two discs (Work Tracker 1888): an agent's key names its owner. A guest is
    // known here by their name alone (their id never leaves the api), so a second of one name counts on from the first:
    // writers only ever join the end of the list, so each keeps their place in it.
    const who = ai ? `ai:${s.by}:${s.agent ?? ''}` : `p:${s.by}`;
    const nth = (met.get(who) ?? 0) + 1;
    met.set(who, nth);
    return {
      key: nth === 1 ? who : `${who}:${nth}`,
      name,
      ai,
      role: i === 0 ? 'Created' : 'Edited',
      ...(colourOf ? { color: presenceColourOf(colourOf, colors[s.by]) } : {}),
    };
  });
}

/** One maker's disc: a person's initials on their colour, an agent's sparkle on its owner's, the brand tint for an
 *  agent nobody here can name and a person icon for a guest. The page header's row and Recent's rows (Work Tracker
 *  1900) both draw it; each brings its size and what the disc does. */
export function MakerDisc({
  maker,
  className,
  ...rest
}: { maker: Pick<Maker, 'name' | 'ai' | 'color'>; className: string } & Omit<
  HTMLAttributes<HTMLSpanElement>,
  'className' | 'style' | 'children'
>) {
  const m = maker;
  return (
    <span
      {...rest}
      style={m.color ? identityVars(m.color) : undefined}
      className={`${className} ${m.color ? IDENTITY_FILL : m.ai ? 'bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-200' : GUEST_DISC_TINT}`}
    >
      {/* The sparkle takes the fill's ink, so it reads on every colour in both appearances. */}
      {m.ai ? (
        <AgentsIcon />
      ) : m.color ? (
        <span className="text-optical-centre">{initialsOf(m.name)}</span>
      ) : (
        <MakerPersonIcon />
      )}
    </span>
  );
}

const DISC =
  'flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold motion-safe:transition-transform motion-safe:duration-150 hover:z-10 hover:-translate-y-0.5 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';

export function PageMakersStackView({ makers }: { makers: readonly Maker[] }) {
  if (makers.length === 0) return null;
  const shown = makers.slice(0, makers.length > STACK_MAX ? STACK_MAX - 1 : STACK_MAX);
  const rest = makers.length - shown.length;
  return (
    <ul
      aria-label="Created and Edited By"
      data-page-makers=""
      className="flex items-center gap-1 pl-1"
    >
      {shown.map((m) => (
        <li key={m.key}>
          <Tooltip label={`${m.name}, ${m.role}`}>
            <MakerDisc
              maker={m}
              tabIndex={0}
              role="img"
              aria-label={`${m.name}, ${m.role}`}
              className={DISC}
            />
          </Tooltip>
        </li>
      ))}
      {rest > 0 ? (
        <li>
          <Tooltip
            label={makers
              .slice(shown.length)
              .map((m) => m.name)
              .join(', ')}
          >
            <span
              tabIndex={0}
              role="img"
              aria-label={`And ${rest} more`}
              className={`${DISC} bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200`}
            >
              +{rest}
            </span>
          </Tooltip>
        </li>
      ) : null}
    </ul>
  );
}

/** The current page's makers, from Page Health's read (nothing before it, nor Offline). */
export function PageMakersStack() {
  const page = usePageKnowledge();
  const { nameOf } = useKnowledgePeople();
  const editors = page.health?.editors;
  if (!editors) return null;
  return <PageMakersStackView makers={makersOf(editors, nameOf, page.health?.colors)} />;
}
