import {
  lucideGraduationCap,
  lucideBell,
  lucideListChecks,
  lucideLock,
  lucideSparkles,
} from '@liveworkspace/icons/lucide';
import { Action, GOLD, INK, LINE, Pill, Quiet, SOFT, Tick } from '@livepeople/ui/scene/kit';
import { lucideGlyph } from '@/site';
import { PhaseBar } from '../scene/journeys';
import { ArtFrame, Slip, Small, Strong } from './frame';

// The feature cards' pictures for what someone is working towards: journeys, actions and the AI that drafts.

const CourseIcon = lucideGlyph(lucideGraduationCap, 18);
const SparklesIcon = lucideGlyph(lucideSparkles, 14);
const InboxIcon = lucideGlyph(lucideBell, 16);
const BoardIcon = lucideGlyph(lucideListChecks, 16);
const LockIcon = lucideGlyph(lucideLock, 16);

export function ReadyMadeArt() {
  return (
    <ArtFrame>
      <div className="space-y-2">
        {[
          ['New Starter', 'Their first three months'],
          ['Becoming a Manager', 'From doing to leading'],
        ].map(([title, line]) => (
          <Slip key={title}>
            <Strong>{title}</Strong>
            <Small>{line}</Small>
          </Slip>
        ))}
      </div>
    </ArtFrame>
  );
}

export function PhasesArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-2.5">
        {[
          ['First Week', 4, 4],
          ['First Month', 2, 5],
          ['First Quarter', 0, 4],
        ].map(([title, done, of]) => (
          <div key={title} className="space-y-1">
            <p className={`flex justify-between text-xs ${INK}`}>
              <span>{title}</span>
              <span className={SOFT}>{`${done} of ${of}`}</span>
            </p>
            <PhaseBar done={Number(done)} of={Number(of)} />
          </div>
        ))}
      </Slip>
    </ArtFrame>
  );
}

export function StepToActionArt() {
  return (
    <ArtFrame>
      <div className="space-y-2">
        <Slip className="flex items-center gap-2.5">
          <Tick />
          <p className={`min-w-0 flex-1 truncate ${INK}`}>Meet the design leads</p>
          <span className={`shrink-0 text-xs font-semibold ${SOFT}`}>Make Action</span>
        </Slip>
        <Slip>
          <Action who="SO" due="Due 8 Jan">
            Meet the design leads
          </Action>
        </Slip>
      </div>
    </ArtFrame>
  );
}

export function CourseStepArt() {
  return (
    <ArtFrame>
      <Slip className="flex items-center gap-3">
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${GOLD}`}>
          <CourseIcon />
        </span>
        <div className="min-w-0">
          <Strong>How We Ship</Strong>
          <Small>A course in Engineering Handbook</Small>
        </div>
      </Slip>
    </ArtFrame>
  );
}

export function FromAnywhereArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-2.5">
        <Action who="PN" due="From a catchup">
          Draft the phase two plan
        </Action>
        <Action who="SO" due="From a meeting">
          Share the launch notes
        </Action>
      </Slip>
    </ArtFrame>
  );
}

export function WhereTheyGoArt() {
  return (
    <ArtFrame>
      <div className="space-y-2">
        {(
          [
            [InboxIcon, 'My Inbox', true],
            [BoardIcon, 'A Plan Board', false],
            [LockIcon, 'Stay in This File', false],
          ] as const
        ).map(([Icon, name, picked]) => (
          <p
            key={name}
            className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-[13px] font-medium ${picked ? `border-[#f5c518] ${GOLD}` : `bg-white dark:bg-slate-900 ${LINE} ${INK}`}`}
          >
            <Icon />
            <span className="text-optical-line">{name}</span>
          </p>
        ))}
      </div>
    </ArtFrame>
  );
}

export function TidyNotesArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-2">
        <Small>migration ok, tired, wants design time, owen search??</Small>
        <p className={`flex items-center gap-1.5 text-xs font-semibold ${SOFT}`}>
          <SparklesIcon />
          Tidied
        </p>
        <Strong>How the Migration Is Going</Strong>
        <Strong>Time With Design</Strong>
      </Slip>
    </ArtFrame>
  );
}

export function PlanWithAiArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-2.5">
        <p className={INK}>Move from support into engineering over six months</p>
        <div className="flex flex-wrap gap-1.5">
          {['Foundations', 'Pairing', 'First Project'].map((phase) => (
            <Pill key={phase} tone={GOLD}>
              {phase}
            </Pill>
          ))}
        </div>
      </Slip>
    </ArtFrame>
  );
}

export function OnAPressArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-3 text-center">
        <p className={`text-xs ${SOFT}`}>This sends these notes to your space’s AI.</p>
        <Quiet>
          <span className="inline-flex items-center gap-1.5">
            <SparklesIcon />
            Ask AI
          </span>
        </Quiet>
      </Slip>
    </ArtFrame>
  );
}
