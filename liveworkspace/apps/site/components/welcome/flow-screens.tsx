'use client';

// The welcome's two swapped parts (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow", "Behaviour"): the
// picture on its stage, and the heading with its lede and the actions of the screens off the steps (the welcome, the
// invitation, the finish). WelcomeFlow renders each through StepSwap, once for the screen shown and once for the
// leaving copy (`gone`), which offers no buttons and takes no focus.
import type { CSSProperties, Ref } from 'react';
import type { BrandApp } from '@liveworkspace/brand';
import type { PendingInvitation } from '@liveworkspace/explorer/new-team';
import { STEP_TITLES } from '@/lib/onboarding';
import { StageArt, type ArtItems, type ArtState } from './art';
import { ARROW, LEDES, STEP_HEAD_LG_PX } from './flow-chrome';
import { stepIndex, type Screen } from './flow-model';
import { invitationLine } from './TeamStep';
import { FAINT, GLASS, INK, MUTED, Pill } from './ui';
import { ownSpaceName, useOwnSpaceName } from '@liveworkspace/ui/own-space';

/** The desktop stage's drawing size; it is shown scaled to fit (useStageScale). */
export const STAGE_W = 1000;
export const STAGE_H = 440;

export function headingFor(
  s: Screen,
  firstName: string,
  invitation: PendingInvitation | null,
): string {
  if (s === 'welcome') return `Welcome in, ${firstName}.`;
  if (s === 'invited') return invitation ? `${invitation.teamName} is waiting for you.` : '';
  if (s === 'finish') return `You are all set, ${firstName}.`;
  return stepIndex(s) >= 0 ? `${STEP_TITLES[s]}.` : '';
}

export function ledeFor(
  s: Screen,
  invitation: PendingInvitation | null,
  opens: { app: BrandApp; label: string } | null,
): string {
  if (s === 'welcome')
    return 'Access every app in liveworkspace from one account, create a team to work together in realtime or just share a link. Want to take two minutes to make it yours?';
  if (s === 'invited')
    return invitation
      ? `${invitation.invitedByName ?? 'Someone'} invited you to their team${
          invitation.organisation ? ` at ${invitation.organisation}` : ''
        }. Join and go straight to their work.`
      : '';
  if (s === 'finish')
    return opens
      ? `Every app is lit and ready. ${opens.label} is ready in ${opens.app} when you are.`
      : 'Every app is lit and ready. Your Home is next.';
  return stepIndex(s) >= 0 ? LEDES[s].replace('{space}', ownSpaceName()) : '';
}

/** The picture: the desktop's stage at its fitted scale, and the phone's own drawing. */
export function StagePicture({
  screen,
  me,
  scale,
  items,
}: {
  screen: Screen;
  me: ArtState;
  scale: number;
  items: ArtItems | undefined;
}) {
  return (
    <div className="flex w-full justify-center">
      <div
        className="wl-height hidden lg:block"
        style={{ width: STAGE_W * scale, height: STAGE_H * scale }}
      >
        <div
          style={{
            width: STAGE_W,
            height: STAGE_H,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          <StageArt screen={screen} me={me} phone={false} items={items} />
        </div>
      </div>
      <div className="flex w-full max-w-[455px] justify-center lg:hidden">
        {screen === 'tools' ? (
          <StageArt screen={screen} me={me} phone items={items} />
        ) : (
          <div className="origin-top scale-100 sm:scale-125 sm:pb-[60px]">
            <StageArt screen={screen} me={me} phone items={items} />
          </div>
        )}
      </div>
    </div>
  );
}

export type FlowHeadProps = {
  screen: Screen;
  /** The leaving copy: no focus target, no live actions. */
  gone: boolean;
  headingRef: Ref<HTMLHeadingElement>;
  firstName: string;
  invitation: PendingInvitation | null;
  openedAt: number;
  /** The Start pick the finish opens, or null when it goes Home. */
  opens: { app: BrandApp; label: string } | null;
  startHref: string;
  next: string;
  skipped: string | null;
  leaving: boolean;
  joining: boolean;
  joinError: string | null;
  onBegin: () => void;
  onLater: () => void;
  onJoin: () => void;
  onProfileFirst: () => void;
};

/** The heading, its lede, and the screens' own actions off the steps. */
export function FlowHead(p: FlowHeadProps) {
  const ownName = useOwnSpaceName();
  const { screen: s, invitation, opens } = p;
  return (
    <div
      className="flex w-full flex-col items-center pb-1.5"
      // A step's heading keeps the same height on a desktop, so the dock under it never moves between steps.
      style={
        stepIndex(s) >= 0 ? ({ '--wl-head': `${STEP_HEAD_LG_PX}px` } as CSSProperties) : undefined
      }
    >
      <div
        className={`flex max-w-[1200px] flex-col items-center text-center lg:min-h-[var(--wl-head,0px)] ${
          s === 'welcome' ? 'mt-10 lg:mt-12' : 'mt-4 lg:mt-2'
        }`}
      >
        <h1
          ref={p.gone ? undefined : p.headingRef}
          tabIndex={p.gone ? undefined : -1}
          className={`text-balance text-[32px] font-bold leading-[1.08] tracking-[-0.035em] outline-none sm:text-[44px] lg:text-[56px] ${INK}`}
        >
          {headingFor(s, p.firstName, invitation)}
        </h1>
        <p
          className={`mt-2.5 max-w-[620px] text-pretty text-base leading-relaxed lg:mt-3 lg:text-lg ${MUTED}`}
        >
          {ledeFor(s, invitation, opens)}
        </p>
      </div>

      {s === 'welcome' ? (
        <div className="mt-7 flex w-full max-w-[360px] flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
          <Pill onClick={p.onBegin} after={ARROW}>
            Begin
          </Pill>
          <Pill kind="glass" onClick={p.onLater} disabled={p.leaving}>
            {`Skip to ${ownName}`}
          </Pill>
        </div>
      ) : null}

      {s === 'invited' && invitation ? (
        <div className="mt-7 flex w-full max-w-[360px] flex-col items-center gap-3 sm:max-w-none">
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Pill onClick={p.onJoin} busy={p.joining} after={ARROW}>
              {p.joining ? 'Joining…' : `Join ${invitation.teamName}`}
            </Pill>
            <Pill kind="glass" onClick={p.onProfileFirst}>
              Set Up My Profile First
            </Pill>
          </div>
          <p className={`text-[13px] ${FAINT}`}>{invitationLine(invitation, p.openedAt)}</p>
          {p.joinError ? (
            <p
              role="alert"
              className="animate-fade-in text-sm font-medium text-red-700 dark:text-red-300"
            >
              {p.joinError}
            </p>
          ) : null}
        </div>
      ) : null}

      {s === 'finish' ? (
        <div className="mt-7 flex w-full max-w-[360px] flex-col items-center gap-5 sm:max-w-none">
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            {opens ? (
              <Pill href={p.startHref} after={ARROW}>
                Open {opens.label}
              </Pill>
            ) : null}
            <Pill
              kind={opens ? 'glass' : 'primary'}
              href={p.next}
              after={opens ? undefined : ARROW}
            >
              Go to Home
            </Pill>
          </div>
          {p.skipped ? (
            <p
              data-skipped-line=""
              className={`${GLASS} max-w-[520px] !rounded-2xl px-4 py-3 text-sm ${MUTED}`}
            >
              {p.skipped}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
