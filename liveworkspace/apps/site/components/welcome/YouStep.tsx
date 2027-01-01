'use client';

// Step 1, You (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow"): the display name, the presence colour
// (Automatic or one of the ten), Show My Google Picture where the account has one, and the time zone confirmed from the
// browser. Saved through the profile API as Settings › Profile saves it: the colour and the picture at once, the name
// on Continue, a zone when one is picked.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  automaticPresenceColour,
  cleanProfileName,
  PRESENCE_COLOURS,
  presenceColour,
  PROFILE_NAME_MAX,
  type PresenceColour,
} from '@liveworkspace/settings/presence';
import type { Profile, ProfileHost } from '@liveworkspace/settings-ui';
import { browserTimeZone, zoneOption, zoneOptions } from '@liveworkspace/settings-ui/welcome';
import { dateFormat } from '@liveworkspace/ui/date-format';
import { useArtItems, useContinue, useStep } from './flow-context';
import { initialsOf } from './flow-model';
import { CheckIcon, ChevronDownIcon, ClockIcon } from './icons';
import { FAINT, FieldLabel, GlassField, INK, MUTED, TILE, Toggle } from './ui';

export type YouProps = {
  /** Their name was saved. */
  onNamed?: () => void;
  host: ProfileHost;
  profile: Profile | null;
  accountName: string;
  /** The account's Google picture, from the profile or the session. */
  picture: string | null;
};

/** The colour someone wears: their pick, or Automatic's from the name. */
export function wornColour(color: string | null, name: string): PresenceColour {
  return presenceColour(color) ?? automaticPresenceColour(name || '?');
}

/** "London · 14:32" (or "2:32 PM", as the reader's locale writes it) for the stage's chip, or null for a zone this browser does not know. */
export function zoneChip(zone: string | null, now = new Date(), locale?: string): string | null {
  if (!zone) return null;
  const option = zoneOption(zone);
  if (!option) return null;
  try {
    const time = dateFormat({ timeZone: zone, hour: '2-digit', minute: '2-digit' }).format(
      now,
      locale,
    );
    return `${option.city} · ${time}`;
  } catch {
    return option.city;
  }
}

function Swatch({
  colour,
  picked,
  onPick,
  automatic = false,
}: {
  colour: PresenceColour;
  picked: boolean;
  onPick: () => void;
  automatic?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={picked}
      aria-label={automatic ? `Automatic (${colour.name})` : colour.name}
      onClick={onPick}
      className="relative flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-600 sm:size-9 dark:focus-visible:outline-sky-300"
    >
      <span
        aria-hidden
        className={`flex size-[30px] items-center justify-center rounded-full ${
          picked
            ? 'ring-2 ring-slate-950 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-[#10141d]'
            : ''
        }`}
        style={{
          background: automatic
            ? 'conic-gradient(#0ea5e9, #10b981, #f59e0b, #ef4444, #8b5cf6, #ec4899, #0ea5e9)'
            : colour.deep,
        }}
      >
        {picked ? <CheckIcon size={15} strokeWidth={3} className="text-white" /> : null}
      </span>
    </button>
  );
}

export function YouStep({ host, profile, accountName, picture, onNamed }: YouProps) {
  const { setArt, announce } = useStep();
  const nameId = useId();
  const [name, setName] = useState(profile?.name ?? accountName);
  const [savedName, setSavedName] = useState(profile?.name ?? accountName);
  const [color, setColor] = useState<string | null>(profile?.color ?? null);
  const [showPicture, setShowPicture] = useState(profile?.showPicture ?? true);
  const [zone, setZone] = useState<string | null>(profile?.timeZone ?? browserTimeZone());
  const [error, setError] = useState<string | null>(null);
  const googlePicture = profile?.googlePicture ?? picture;

  const shownName = name.trim() || accountName;
  const worn = wornColour(color, shownName);
  useEffect(() => {
    setArt({
      initials: initialsOf(shownName),
      displayName: shownName,
      colour: { value: worn.value, deep: worn.deep, name: worn.name },
      timeLabel: zoneChip(zone),
    });
  }, [setArt, shownName, worn, zone]);

  const save = async (patch: Parameters<ProfileHost['save']>[0], said: string) => {
    setError(null);
    const result = await host.save(patch);
    if (!result.ok) {
      const words = host.errorMessage?.(result.error) ?? 'Couldn’t save that. Try again.';
      setError(words);
      announce(words);
      return false;
    }
    announce(said);
    return true;
  };

  // The colour, the picture choice and the time zone are each saved at once, so picks can overlap. Each keeps what
  // the server last took (its newest write answered OK) and which write is the newest: only the newest speaks, and a
  // refused one puts back what the server holds, never a value an earlier write only showed (as the Settings
  // Profile's editor does).
  const instant = useRef({
    color: { turn: 0, taken: { turn: 0, value: color } },
    showPicture: { turn: 0, taken: { turn: 0, value: showPicture } },
    timeZone: { turn: 0, taken: { turn: 0, value: zone } },
  });
  const saveAtOnce = async <K extends keyof typeof instant.current>(
    key: K,
    value: (typeof instant.current)[K]['taken']['value'],
    said: string,
    show: (value: (typeof instant.current)[K]['taken']['value']) => void,
  ) => {
    const field = instant.current[key];
    const mine = ++field.turn;
    show(value);
    setError(null);
    const result = await host.save({ [key]: value });
    if (result.ok && mine > field.taken.turn) field.taken = { turn: mine, value };
    if (mine !== field.turn) return;
    if (result.ok) {
      announce(said);
      return;
    }
    const words = host.errorMessage?.(result.error) ?? 'Couldn’t save that. Try again.';
    setError(words);
    announce(words);
    show(field.taken.value);
  };

  const pick = (next: string | null) => {
    const label = next ? (presenceColour(next)?.name ?? 'Your colour') : 'Automatic';
    return saveAtOnce('color', next, `${label} saved.`, (value) => {
      setColor(value);
      host.onColour?.(value);
    });
  };

  // The picture's orbiting colours pick, as the swatches do.
  useArtItems(
    Object.fromEntries(
      PRESENCE_COLOURS.map((c) => [
        c.value,
        { label: `Choose ${c.name}`, pressed: color === c.value, run: () => void pick(c.value) },
      ]),
    ),
  );

  useContinue(async () => {
    const cleaned = cleanProfileName(name);
    if (name.trim() === savedName.trim()) return true;
    const ok = await save({ name: cleaned }, 'Name saved.');
    if (ok) {
      setSavedName(name);
      onNamed?.();
    }
    return ok;
  });

  const zones = useMemo(() => zoneOptions([zone]), [zone]);
  const automatic = automaticPresenceColour(shownName || '?');

  // Each field on a tile of its own, as Connect's services are: the name, the colours, then the picture and the zone
  // stacked in the third column.
  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-stretch lg:gap-4">
      <div className={TILE}>
        <GlassField
          label="Display Name"
          value={name}
          onChange={setName}
          maxLength={PROFILE_NAME_MAX}
          autoComplete="name"
          hint={name.trim() ? undefined : `Shown as ${accountName}`}
        />
      </div>
      <div className={`flex min-w-0 flex-col gap-[7px] ${TILE}`}>
        <span id={nameId} className={`text-[13px] font-semibold leading-[18px] ${MUTED}`}>
          Colour · {color ? worn.name : `Automatic (${automatic.name})`}
        </span>
        <div
          role="radiogroup"
          aria-labelledby={nameId}
          className="-mx-1.5 flex flex-wrap gap-x-0.5 gap-y-1 sm:gap-x-0"
        >
          <Swatch
            colour={automatic}
            automatic
            picked={color === null}
            onPick={() => void pick(null)}
          />
          {PRESENCE_COLOURS.map((c) => (
            <Swatch
              key={c.value}
              colour={c}
              picked={color === c.value}
              onPick={() => void pick(c.value)}
            />
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-3 lg:gap-4">
        {googlePicture ? (
          <div className={`flex items-center justify-between gap-3 ${TILE}`}>
            <span className="flex min-w-0 items-center gap-2.5">
              <img
                src={googlePicture}
                alt=""
                referrerPolicy="no-referrer"
                className="size-8 shrink-0 rounded-full object-cover"
              />
              <span className={`text-[13px] font-semibold ${MUTED}`}>Google Picture</span>
            </span>
            <Toggle
              label="Show My Google Picture"
              on={showPicture}
              onChange={(on) => {
                void saveAtOnce(
                  'showPicture',
                  on,
                  on ? 'Picture shown.' : 'Picture hidden.',
                  setShowPicture,
                );
              }}
            />
          </div>
        ) : null}
        <div className={`flex flex-1 flex-col gap-[7px] ${TILE}`}>
          <FieldLabel htmlFor={`${nameId}-zone`}>Time Zone</FieldLabel>
          {/* One field: the clock, the zone in words and the chevron sit inside the box the picker opens from. */}
          <div className="relative">
            <ClockIcon
              size={16}
              className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 ${FAINT}`}
            />
            <select
              id={`${nameId}-zone`}
              value={zone ?? ''}
              onChange={(e) => {
                void saveAtOnce('timeZone', e.target.value, 'Time zone saved.', setZone);
              }}
              className={`h-12 w-full cursor-pointer appearance-none truncate rounded-[14px] bg-white pl-10 pr-10 text-base font-medium outline-none ring-1 ring-slate-300 transition-shadow hover:ring-slate-400 focus-visible:ring-2 focus-visible:ring-sky-600 sm:text-sm dark:bg-white/[0.06] dark:[color-scheme:dark] dark:ring-white/15 dark:hover:ring-white/25 dark:focus-visible:ring-sky-300 ${INK}`}
            >
              {zone === null ? (
                <option value="" disabled>
                  Choose a Time Zone
                </option>
              ) : null}
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.city} ({z.offset}){z.region ? `, ${z.region}` : ''}
                </option>
              ))}
            </select>
            <ChevronDownIcon
              size={16}
              className={`pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 ${FAINT}`}
            />
          </div>
        </div>
      </div>
      {error ? (
        <p
          role="alert"
          className="animate-fade-in text-sm font-medium text-red-700 lg:col-span-3 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
