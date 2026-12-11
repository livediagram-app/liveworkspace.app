'use client';

// The stage's frame: what the pictures show of the person's choices, the desktop's and the phone's sizes. Part of the
// welcome's stage (../art.tsx).

import type { BrandApp } from '@liveworkspace/brand';
import { BRAND_APPS } from '@liveworkspace/brand';

/** What the pictures show of the person's own choices, so the stage answers as they pick. */
export type ArtState = {
  initials: string;
  displayName: string;
  /** The presence colour worn (picked, or Automatic's), as stored and its deep shade. */
  colour: { value: string; deep: string; name: string };
  /** "London · 14:32", or null before the zone is known. */
  timeLabel: string | null;
  teamName: string;
  invitees: readonly string[];
  invitation: { teamName: string; inviter: string; memberCount: number; joined: boolean } | null;
  connect: { drive: boolean; google: boolean; push: boolean };
  ai: { own: boolean; saved: boolean };
  tools: { mcp: boolean; cli: boolean };
  start: { app: BrandApp; label: string };
};

export const W = 1000;
export const H = 440;
export const CX = 500;
export const CY = 200;
export const PW = 350;
export const PH = 240;
export const PCX = PW / 2;

export const word = (app: BrandApp) => BRAND_APPS[app].word;
export const SLATE = { light: '#0ea5e9', dark: '#8b5cf6' };

export function Frame({
  width,
  height,
  children,
}: {
  width: number;
  height: number;
  children: React.ReactNode;
}) {
  return (
    <div aria-hidden className="relative" style={{ width, height }}>
      {children}
    </div>
  );
}

export function AppLabel({ app }: { app: BrandApp }) {
  return (
    <span className="whitespace-nowrap text-[13px] font-semibold leading-none text-slate-950 dark:text-slate-50">
      <span className="font-medium text-slate-500 dark:text-slate-400">live</span>
      {word(app)}
    </span>
  );
}
