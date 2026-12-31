import type { ReactNode } from 'react';
import {
  lucideDownload,
  lucideEyeOff,
  lucideLock,
  lucideLogIn,
  lucideMail,
  lucideSearch,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@/site';
import { AddedBy } from '../scene/assistants';
import { RuleStep } from '../scene/automations';
import { GOLD, INK, LINE, SOFT, Tick } from '@livepeople/ui/scene/kit';
import { ShareWarning } from '../scene/sharing';
import { ArtFrame, Slip, Small, Strong } from './frame';

const LockIcon = lucideGlyph(lucideLock, 26);
const SignInIcon = lucideGlyph(lucideLogIn, 18);
const DownloadIcon = lucideGlyph(lucideDownload, 18);
const SearchIcon = lucideGlyph(lucideSearch, 16);
const MailIcon = lucideGlyph(lucideMail, 18);
const HiddenIcon = lucideGlyph(lucideEyeOff, 14);

const Disc = ({ children }: { children: ReactNode }) => (
  <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${GOLD}`}>
    {children}
  </span>
);

export function OnlyYoursArt() {
  return (
    <ArtFrame>
      <span className={`mx-auto flex size-20 items-center justify-center rounded-3xl ${GOLD}`}>
        <LockIcon size={34} />
      </span>
    </ArtFrame>
  );
}

export function WarningArt() {
  return (
    <ArtFrame>
      <ShareWarning />
    </ArtFrame>
  );
}

export function RolesArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-1.5">
        {[
          ['Owner', 'Everything'],
          ['Editor', 'Changes records'],
          ['Participant', 'Reads and comments'],
          ['Viewer', 'Reads'],
        ].map(([role, can]) => (
          <div key={role} className="flex justify-between text-xs">
            <span className={`font-semibold ${INK}`}>{role}</span>
            <span className={SOFT}>{can}</span>
          </div>
        ))}
      </Slip>
    </ArtFrame>
  );
}

export function SignInArt() {
  return (
    <ArtFrame>
      <Slip className="flex items-center gap-3">
        <Disc>
          <SignInIcon />
        </Disc>
        <div>
          <Strong>Sign in to open this</Strong>
          <Small>And only if you were let in</Small>
        </div>
      </Slip>
    </ArtFrame>
  );
}

export function SearchArt() {
  return (
    <ArtFrame>
      <div className="space-y-2">
        <div
          className={`flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-[13px] dark:bg-slate-900 ${LINE} ${INK}`}
        >
          <SearchIcon className={SOFT} /> Priya
        </div>
        <Slip>
          <Strong>Priya Nair</Strong>
          <Small>41 records, changed today</Small>
        </Slip>
      </div>
    </ArtFrame>
  );
}

export function ExportArt() {
  return (
    <ArtFrame>
      <Slip className="flex items-center gap-3">
        <Disc>
          <DownloadIcon />
        </Disc>
        <div>
          <Strong>Priya Nair.json</Strong>
          <Small>Every record and review</Small>
        </div>
      </Slip>
    </ArtFrame>
  );
}

export function RuleArt() {
  return (
    <ArtFrame>
      <div className="space-y-2">
        <RuleStep icon="when" when="When">
          An action is overdue
        </RuleStep>
        <RuleStep icon="then" when="Then">
          Email me about it
        </RuleStep>
      </div>
    </ArtFrame>
  );
}

export function EmailArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-2">
        <div className="flex items-center gap-3">
          <Disc>
            <MailIcon />
          </Disc>
          <Strong>Our catchup on 17 December</Strong>
        </div>
        <Small>Agreed actions: introduce Priya to the design leads, by 8 January.</Small>
      </Slip>
    </ArtFrame>
  );
}

export function LeftOutArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-2">
        {['How it felt', 'Unmarked notes', 'Performance'].map((what) => (
          <p key={what} className={`flex items-center gap-2 text-xs ${SOFT}`}>
            <HiddenIcon className="shrink-0" />
            {what} never leaves
          </p>
        ))}
      </Slip>
    </ArtFrame>
  );
}

export function PreviewArt() {
  return (
    <ArtFrame>
      <Slip className="flex items-start gap-3">
        <Tick done />
        <div>
          <Strong>I have read the preview</Strong>
          <Small>Off until you turn it on</Small>
        </div>
      </Slip>
    </ArtFrame>
  );
}

export function PasteArt() {
  return (
    <ArtFrame>
      <div className="space-y-2">
        <p className="ml-auto w-fit rounded-2xl rounded-br-md bg-[#f5c518] px-3 py-2 text-[13px] text-[#2a1f00]">
          Write up my notes on Priya
        </p>
        <Slip>
          <Strong>Draft catchup added</Strong>
          <Small>Yours to read, change and finish</Small>
        </Slip>
      </div>
    </ArtFrame>
  );
}

export function MarkedArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-2">
        <Strong>Settled into leading</Strong>
        <AddedBy />
      </Slip>
    </ArtFrame>
  );
}

export function RefusedArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-2">
        {['Send the summary', 'Share a person', 'Mark a part to share'].map((what) => (
          <p key={what} className={`flex items-center justify-between gap-2 text-xs ${INK}`}>
            {what}
            <span className="font-semibold text-[#b42318] dark:text-[#fdba9b]">You only</span>
          </p>
        ))}
      </Slip>
    </ArtFrame>
  );
}

export function NamesArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-1.5 font-mono !text-xs">
        <p className={SOFT}>list people</p>
        <p className={INK}>Ella Novak</p>
        <p className={INK}>Owen Price</p>
        <p className={INK}>Priya Nair</p>
      </Slip>
    </ArtFrame>
  );
}
