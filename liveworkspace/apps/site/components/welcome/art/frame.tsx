'use client';

// The stage's frame: what the pictures show of the person's choices, the desktop's and the phone's sizes, and the
// buttons an item of a picture becomes where it has a row below (onboarding.md "Behaviour", Pictures you can press).
// Part of the welcome's stage (../art.tsx).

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
  ai: { own: boolean; saved: boolean; off: boolean };
  tools: { mcp: boolean; cli: boolean };
  // `focus`: the app chosen at the top, whose six templates show; null for none (owner, 2026-12-12).
  start: { app: BrandApp; label: string; focus?: BrandApp | null };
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

/** What pressing an item of the picture does: the same as its row's control. `pressed` for a choice (the item picked
 *  says so), absent for an action (Connect). */
export type ArtItem = { label: string; run: () => void; pressed?: boolean; disabled?: boolean };

/** The items a step offers in its picture, by the item's key; an item with none stays a picture. */
export type ArtItems = Readonly<Record<string, ArtItem>>;

/** A picture. Decorative (hidden from screen readers) unless it holds buttons: then it is a group named `label`, and
 *  everything in it but the buttons is marked hidden by the picture itself. */
export function Frame({
  width,
  height,
  label,
  children,
}: {
  width: number;
  height: number;
  label?: string;
  children: React.ReactNode;
}) {
  if (!label)
    return (
      <div aria-hidden className="relative" style={{ width, height }}>
        {children}
      </div>
    );
  return (
    <div role="group" aria-label={label} className="relative" style={{ width, height }}>
      {children}
    </div>
  );
}

/** An item of a picture, centred on its own box of `size`: a button doing what its row does when the step offers it
 *  (named, focusable with the ring, a slight lift on hover, at least 44 px to press), else just the picture. */
export function ArtButton({
  item,
  size,
  round = true,
  children,
}: {
  item: ArtItem | undefined;
  size: number;
  round?: boolean;
  children: React.ReactNode;
}) {
  const box = Math.max(size, 44);
  if (!item)
    return (
      <span
        aria-hidden
        className="flex items-center justify-center"
        style={{ width: box, height: box }}
      >
        {children}
      </span>
    );
  return (
    <button
      type="button"
      aria-label={item.label}
      aria-pressed={item.pressed}
      disabled={item.disabled}
      onClick={item.run}
      data-art-item=""
      className={`group flex cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-600 disabled:cursor-default dark:focus-visible:outline-sky-300 ${
        round ? 'rounded-full' : 'rounded-2xl'
      }`}
      style={{ width: box, height: box }}
    >
      <ArtLift>{children}</ArtLift>
    </button>
  );
}

/** The picture inside an art button, lifting on hover and pressing in on a press (a picture, never text). */
function ArtLift({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden
      className="flex items-center justify-center transition-transform duration-micro ease-out group-hover:-translate-y-[3px] group-active:translate-y-0 group-active:scale-95 group-disabled:translate-y-0 group-disabled:scale-100"
    >
      {children}
    </span>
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
