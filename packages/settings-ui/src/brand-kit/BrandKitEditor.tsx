'use client';

// The brand kit editor (liveworkspace/docs/specs/003-accounts/brand-kit.md "Where people edit it"): Logos, Colours,
// Fonts and, on a team's kit, Start New Team Documents Branded, edited in place as a draft the view saves. Read only
// for a team's member. Every value is the kit's shape (@liveworkspace/settings/brand-kit), so what is drawn is what is
// saved.
import { useId, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react';
import { FONTS } from '@liveworkspace/model-core/fonts';
import {
  BRAND_COLOUR_NAME_MAX,
  BRAND_COLOURS_MAX,
  BRAND_KIT_NAME_MAX,
  BRAND_ROLE_LABELS,
  BRAND_ROLES,
  type BrandColour,
  type BrandKit,
  type BrandRole,
} from '@liveworkspace/settings/brand-kit';
import { Select, SwitchRow } from '@liveworkspace/ui';
import { BUTTON, INPUT } from '../account-panels/account-ui';
import {
  browserLogoCodec,
  fitLogo,
  LogoError,
  LOGO_MAX_KB,
  type LogoCodec,
  type LogoPicture,
} from './fit-logo';

const SECTION_TITLE = 'text-sm font-semibold text-slate-900 dark:text-white';
const MUTED = 'text-xs text-slate-600 dark:text-slate-400';

// The colour a new swatch starts on, by how many the kit has: a calm spread a person then makes their own.
const STARTERS: readonly [string, BrandRole][] = [
  ['#1e3a5f', 'primary'],
  ['#0e9f8e', 'accent'],
  ['#f2765a', 'highlight'],
  ['#f4ede2', 'light'],
  ['#14202e', 'dark'],
];

/** A typed colour as a kit keeps it: `#rrggbb`, lower case; `#rgb` and a missing `#` taken too. Null otherwise. */
export function readHex(text: string): string | null {
  const t = text.trim().replace(/^#/, '').toLowerCase();
  if (t.length !== 3 && t.length !== 6) return null;
  for (const c of t) if (!'0123456789abcdef'.includes(c)) return null;
  return `#${t.length === 3 ? [...t].map((c) => c + c).join('') : t}`;
}

const fontOf = (id: string) => FONTS.find((f) => f.id === id);

export function BrandKitEditor({
  kit,
  onChange,
  readOnly,
  team,
  codec = browserLogoCodec,
}: {
  kit: BrandKit;
  onChange: (kit: BrandKit) => void;
  readOnly: boolean;
  // A team's kit: its name stands in for the kit's, and it has the Start Branded switch.
  team: { name: string } | null;
  codec?: LogoCodec<LogoPicture>;
}) {
  const nameId = useId();
  const set = (patch: Partial<BrandKit>) => onChange({ ...kit, ...patch });
  return (
    <div className="flex flex-col gap-6" data-brand-kit-editor="">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={nameId} className={SECTION_TITLE}>
          Name
        </label>
        {readOnly ? (
          <p id={nameId} className="text-sm text-slate-800 dark:text-slate-200">
            <bdi>{kit.name || team?.name || 'My Kit'}</bdi>
          </p>
        ) : (
          <input
            id={nameId}
            className={`${INPUT} max-w-sm`}
            value={kit.name}
            maxLength={BRAND_KIT_NAME_MAX}
            placeholder={team?.name ?? 'My Kit'}
            onChange={(e) => set({ name: e.target.value })}
          />
        )}
      </div>

      <section aria-label="Logos" className="flex flex-col gap-3">
        <h3 className={SECTION_TITLE}>Logos</h3>
        <div className="grid grid-cols-1 gap-3 @md/kit:grid-cols-2">
          {(['light', 'dark'] as const).map((side) => (
            <LogoTile
              key={side}
              side={side}
              logo={kit.logos[side]}
              readOnly={readOnly}
              codec={codec}
              onLogo={(logo) => set({ logos: { ...kit.logos, [side]: logo } })}
            />
          ))}
        </div>
      </section>

      <ColoursSection
        colours={kit.colours}
        readOnly={readOnly}
        onColours={(colours) => set({ colours })}
      />

      <section aria-label="Fonts" className="flex flex-col gap-3">
        <h3 className={SECTION_TITLE}>Fonts</h3>
        <div className="grid grid-cols-1 gap-3 @md/kit:grid-cols-2">
          <FontField
            label="Headings"
            value={kit.fonts.heading}
            readOnly={readOnly}
            onChange={(heading) => set({ fonts: { ...kit.fonts, heading } })}
          />
          <FontField
            label="Body"
            value={kit.fonts.body}
            readOnly={readOnly}
            onChange={(body) => set({ fonts: { ...kit.fonts, body } })}
          />
        </div>
      </section>

      {team ? (
        <SwitchRow
          checked={kit.startBranded}
          disabled={readOnly}
          onChange={(startBranded) => set({ startBranded })}
          data-brand-start-branded=""
          className="rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-700"
        >
          <span className="flex flex-col gap-0.5 text-left">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Start New Team Documents Branded
            </span>
            <span className={MUTED}>Anyone can still change a document’s style.</span>
          </span>
        </SwitchRow>
      ) : null}
    </div>
  );
}

function LogoTile({
  side,
  logo,
  readOnly,
  codec,
  onLogo,
}: {
  side: 'light' | 'dark';
  logo: string | null;
  readOnly: boolean;
  codec: LogoCodec<LogoPicture>;
  onLogo: (logo: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const label = side === 'light' ? 'On Light Pages' : 'On Dark Pages';
  // Reading a picture takes a moment: it goes into the kit as it is then, not as it was when the file was picked.
  const latest = useRef(onLogo);
  useLayoutEffect(() => {
    latest.current = onLogo;
  });
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setProblem(null);
    try {
      const fitted = await fitLogo(file, codec);
      latest.current(fitted);
    } catch (err) {
      setProblem(
        err instanceof LogoError && err.code === 'logo_too_large'
          ? `That logo is too detailed to keep. Try a simpler file under ${LOGO_MAX_KB} KB.`
          : 'That file isn’t a picture we can read. Try a PNG, JPEG, WebP or SVG.',
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      className="flex flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
      data-brand-logo={side}
    >
      <div
        className={`flex h-24 items-center justify-center px-6 ${
          side === 'light' ? 'bg-white' : 'bg-slate-900'
        }`}
      >
        {logo ? (
          <img
            src={logo}
            alt={`Logo for ${side} pages`}
            className="max-h-14 max-w-full object-contain"
          />
        ) : (
          <span className={`text-xs ${side === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
            No logo yet
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-3 py-2 dark:border-slate-700">
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{label}</span>
        {readOnly ? null : (
          <span className="flex items-center gap-1">
            {logo ? (
              <button
                type="button"
                className={`${BUTTON.danger} px-2 py-1 text-xs`}
                aria-label={`Remove the logo for ${side} pages`}
                onClick={() => onLogo(null)}
              >
                Remove
              </button>
            ) : null}
            <button
              type="button"
              className={`${BUTTON.secondary} px-3 py-1 text-xs`}
              aria-busy={busy || undefined}
              aria-label={`${logo ? 'Replace' : 'Upload'} the logo for ${side} pages`}
              onClick={() => input.current?.click()}
            >
              {busy ? 'Reading…' : logo ? 'Replace' : 'Upload'}
            </button>
            <input
              ref={input}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              data-brand-logo-input={side}
              onChange={(e) => void pick(e)}
            />
          </span>
        )}
      </div>
      {problem ? (
        <p
          role="alert"
          className="border-t border-slate-200 px-3 py-2 text-xs text-rose-700 dark:border-slate-700 dark:text-rose-300"
        >
          {problem}
        </p>
      ) : null}
    </div>
  );
}

function ColoursSection({
  colours,
  readOnly,
  onColours,
}: {
  colours: readonly BrandColour[];
  readOnly: boolean;
  onColours: (colours: BrandColour[]) => void;
}) {
  const add = () => {
    const [hex, role] = STARTERS[colours.length % STARTERS.length]!;
    onColours([...colours, { name: BRAND_ROLE_LABELS[role], hex, role }]);
  };
  const full = colours.length >= BRAND_COLOURS_MAX;
  return (
    <section aria-label="Colours" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className={SECTION_TITLE}>Colours</h3>
        {readOnly ? null : (
          <button
            type="button"
            className={`${BUTTON.secondary} px-3 py-1 text-xs`}
            disabled={full}
            onClick={add}
          >
            Add Colour
          </button>
        )}
      </div>
      {full && !readOnly ? (
        <p className={MUTED}>{`A kit holds up to ${BRAND_COLOURS_MAX} colours.`}</p>
      ) : null}
      {colours.length === 0 ? (
        <p className={MUTED}>
          {readOnly
            ? 'No colours yet.'
            : 'No colours yet. Add your brand’s, each with the part it plays.'}
        </p>
      ) : (
        <ul
          className="grid grid-cols-2 gap-3 @md/kit:grid-cols-3 @3xl/kit:grid-cols-5"
          data-brand-colours=""
        >
          {colours.map((colour, i) => (
            <ColourTile
              key={i}
              colour={colour}
              readOnly={readOnly}
              onChange={(next) => onColours(colours.map((c, j) => (j === i ? next : c)))}
              onRemove={() => onColours(colours.filter((_, j) => j !== i))}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function ColourTile({
  colour,
  readOnly,
  onChange,
  onRemove,
}: {
  colour: BrandColour;
  readOnly: boolean;
  onChange: (colour: BrandColour) => void;
  onRemove: () => void;
}) {
  const hexId = useId();
  // What is typed, kept until it reads as a colour.
  const [typed, setTyped] = useState(colour.hex);
  const [shownHex, setShownHex] = useState(colour.hex);
  if (shownHex !== colour.hex) {
    setShownHex(colour.hex);
    setTyped(colour.hex);
  }
  const bad = readHex(typed) === null;
  const swatch = (
    <span
      aria-hidden
      className="block h-14 w-full rounded-lg ring-1 ring-inset ring-black/10 dark:ring-white/15"
      style={{ backgroundColor: colour.hex }}
    />
  );
  if (readOnly) {
    return (
      <li className="flex min-w-0 flex-col gap-1.5" data-brand-colour={colour.hex}>
        {swatch}
        <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
          <bdi>{colour.name}</bdi>
        </span>
        <span className={MUTED}>
          {BRAND_ROLE_LABELS[colour.role]} · {colour.hex.toUpperCase()}
        </span>
      </li>
    );
  }
  return (
    <li
      className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-slate-200 p-2 dark:border-slate-700"
      data-brand-colour={colour.hex}
    >
      {swatch}
      <input
        aria-label="Colour name"
        className={`${INPUT} px-2 py-1 text-sm font-semibold`}
        value={colour.name}
        maxLength={BRAND_COLOUR_NAME_MAX}
        onChange={(e) => onChange({ ...colour, name: e.target.value })}
      />
      <Select
        aria-label={`${colour.name || 'Colour'} role`}
        size="sm"
        value={colour.role}
        onChange={(e) => onChange({ ...colour, role: e.target.value as BrandRole })}
      >
        {BRAND_ROLES.map((role) => (
          <option key={role} value={role}>
            {BRAND_ROLE_LABELS[role]}
          </option>
        ))}
      </Select>
      {/* Wraps on a narrow tile (a phone's two columns), so the hex keeps all seven characters. */}
      <div className="flex flex-wrap items-center gap-1">
        <label htmlFor={hexId} className="sr-only">
          {`${colour.name || 'Colour'} hex`}
        </label>
        <input
          id={hexId}
          className={`${INPUT} min-w-[5rem] flex-1 px-2 py-1 font-mono text-xs uppercase`}
          value={typed}
          aria-invalid={bad || undefined}
          spellCheck={false}
          maxLength={7}
          onChange={(e) => {
            setTyped(e.target.value);
            const hex = readHex(e.target.value);
            if (hex) onChange({ ...colour, hex });
          }}
          onBlur={() => setTyped(colour.hex)}
        />
        <button
          type="button"
          className={`${BUTTON.danger} px-2 py-1 text-xs`}
          aria-label={`Remove ${colour.name || 'this colour'}`}
          onClick={onRemove}
        >
          Remove
        </button>
      </div>
    </li>
  );
}

function FontField({
  label,
  value,
  readOnly,
  onChange,
}: {
  label: string;
  value: string;
  readOnly: boolean;
  onChange: (font: string) => void;
}) {
  const id = useId();
  const font = fontOf(value);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      {readOnly ? (
        <p
          id={id}
          className="text-base text-slate-900 dark:text-white"
          style={{ fontFamily: font?.stack }}
        >
          {font?.label ?? value} <span className={MUTED}>{font?.kind}</span>
        </p>
      ) : (
        <Select
          id={id}
          value={value}
          style={{ fontFamily: font?.stack }}
          onChange={(e) => onChange(e.target.value)}
        >
          {FONTS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label} · {f.kind}
            </option>
          ))}
        </Select>
      )}
    </div>
  );
}
