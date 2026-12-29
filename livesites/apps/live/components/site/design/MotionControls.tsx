'use client';
// The Design panel's Motion (site-editor.md "Right panel", Motion; docs/specs/030-site/animation.md; Thomas,
// 2026-12-29: "make it possible to add the sort of animations one might expect on a website, like fades etc and then
// let me configure them in the right sidebar"): the Theme Reveal switch (the theme's own reveal, never with an
// entrance), the entrance as small tiles, each its movement's glyph with its name
// inside it (the glyph plays its movement on hover), then its Duration, Delay, Easing and Plays, Stagger Children for
// a group or section, and Hover for a button, a group or a picture. Play, at the group's top, replays it on the
// canvas; so does every change. Motion is the same at every size: `editor` is the node's Desktop base.
import {
  ANIM_EASINGS,
  ANIM_EFFECTS,
  ANIM_LABELS,
  EASING_LABELS,
  HOVER_EFFECTS,
  HOVER_LABELS,
  HOVER_TYPES,
  STAGGER_TYPES,
  themeAnimTiming,
  type AnimEasing,
  type AnimEffect,
  type SiteAnim,
} from '@livesites/design/site';
import { lucidePlay } from '@liveworkspace/icons/lucide';
import { lucideGlyph, Tooltip } from '@livesites/ui';
import type { PropEditor } from '../SiteDesignPanel';
import { PanelSection } from '../site-ui';
import { Field, PictureChoice, SwitchField } from './fields';
import { playAfterEdit, playOnCanvas } from './motion-play';
import { StepSlider, type Step } from './StepSlider';

const PlayIcon = lucideGlyph(lucidePlay, 12);

const seconds = (ms: number) => `${+(ms / 1000).toFixed(2)} s`;
const DURATIONS: Step<number>[] = [200, 300, 400, 500, 600, 700, 800, 1000, 1200, 1500, 2000].map(
  (v) => ({ value: v, label: seconds(v) }),
);
const DELAYS: Step<number>[] = [0, 100, 200, 300, 500, 700, 1000, 1500, 2000].map((v) => ({
  value: v,
  label: v ? seconds(v) : 'None',
}));
const STEPS: Step<number>[] = [40, 60, 80, 120, 160, 200, 300].map((v) => ({
  value: v,
  label: `${v} ms`,
}));
/** A step for a stagger chosen first. */
const FIRST_STEP = 80;

/** The step nearest a value, for a slider whose stored value may fall between its steps (the theme's duration). */
const nearest = (steps: readonly Step<number>[], v: number) =>
  steps.reduce((a, b) => (Math.abs(b.value - v) < Math.abs(a.value - v) ? b : a)).value;

/** Where each tile's box starts, for its glyph and the hover that plays it. */
const GLYPH_FROM: Readonly<Record<AnimEffect, string>> = {
  fade: 'none',
  'fade-up': 'translateY(4px)',
  'fade-down': 'translateY(-4px)',
  'fade-left': 'translateX(5px)',
  'fade-right': 'translateX(-5px)',
  'zoom-in': 'scale(0.55)',
  'zoom-out': 'scale(1.4)',
  'blur-in': 'none',
  'slide-up': 'translateY(7px)',
  flip: 'perspective(30px) rotateX(-70deg)',
  rise: 'translateY(5px)',
};

// The tiles' glyphs play their movement while the tile is hovered or focused, never under reduced motion.
const GLYPH_CSS = `@media (prefers-reduced-motion: no-preference){:is(button:hover,button:focus-visible)>[data-motion-glyph] .lsm-in{animation:lsm-in 700ms cubic-bezier(0.22,1,0.36,1) both}:is(button:hover,button:focus-visible)>[data-motion-glyph] .lsm-in:nth-child(3){animation-delay:90ms}:is(button:hover,button:focus-visible)>[data-motion-glyph] .lsm-in:nth-child(4){animation-delay:180ms}}@keyframes lsm-in{from{opacity:0;transform:var(--lsm-from);filter:var(--lsm-blur,none)}}`;

/** A tile's picture: a box (Rise: three words) at rest, its starting place a faint outline behind it. */
function EffectGlyph({ effect }: { effect: AnimEffect | 'none' }) {
  if (effect === 'none')
    return (
      <svg viewBox="0 0 20 14" className="h-4 w-6" aria-hidden>
        <circle cx="10" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.3" />
        <path d="m6.5 10.5 7-7" stroke="currentColor" strokeWidth="1.3" />
      </svg>
    );
  const from = GLYPH_FROM[effect];
  const style = {
    '--lsm-from': from,
    ...(effect === 'blur-in' ? { '--lsm-blur': 'blur(1.5px)' } : {}),
    transformBox: 'fill-box',
    transformOrigin: effect === 'flip' ? '50% 0' : '50% 50%',
  } as React.CSSProperties;
  const ghost = from !== 'none' ? { transform: from, transformBox: 'fill-box' as const } : {};
  return (
    <svg viewBox="0 0 20 14" className="h-4 w-6 overflow-visible" data-motion-glyph aria-hidden>
      {effect === 'rise' ? (
        <>
          <rect x="1" y="4" width="18" height="6" rx="1" fill="none" opacity="0" />
          {[1.5, 7.5, 13.5].map((x) => (
            <rect
              key={x}
              className="lsm-in"
              x={x}
              y="5"
              width="5"
              height="4"
              rx="1"
              fill="currentColor"
              style={style}
            />
          ))}
        </>
      ) : (
        <>
          <rect
            x="5"
            y="2.5"
            width="10"
            height="9"
            rx="2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="2 1.5"
            opacity={from === 'none' ? 0 : 0.45}
            style={ghost}
          />
          <rect
            className="lsm-in"
            x="5"
            y="2.5"
            width="10"
            height="9"
            rx="2"
            fill="currentColor"
            opacity={effect === 'fade' ? 0.55 : effect === 'blur-in' ? 0.75 : 1}
            style={style}
          />
        </>
      )}
    </svg>
  );
}

/** An easing's curve, drawn as a line from bottom left to top right. */
const CURVES: Readonly<Record<AnimEasing | 'theme', string>> = {
  theme: 'M3 12C6 3 10 3 17 3',
  smooth: 'M3 12C6 3 10 3 17 3',
  bouncy: 'M3 12C7 0 10 1 17 3',
  snappy: 'M3 12C4 4 6 3 17 3',
  linear: 'M3 12 17 3',
};
function EasingGlyph({ easing }: { easing: AnimEasing | 'theme' }) {
  return (
    <svg viewBox="0 0 20 14" className="h-4 w-6" aria-hidden>
      <path
        d={CURVES[easing]}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray={easing === 'theme' ? '2 2.5' : undefined}
      />
    </svg>
  );
}

const EFFECT_OPTIONS = (['none', ...ANIM_EFFECTS] as const).map((e) => ({
  value: e,
  label: e === 'none' ? 'None' : ANIM_LABELS[e],
  caption: true,
  picture: <EffectGlyph effect={e} />,
}));
const EASING_OPTIONS = (['theme', ...ANIM_EASINGS] as const).map((e) => ({
  value: e,
  label: e === 'theme' ? 'Theme' : EASING_LABELS[e],
  picture: <EasingGlyph easing={e} />,
}));
const PLAYS = [
  { value: 'once', label: 'Once', picture: null, caption: true },
  { value: 'every', label: 'Every Time', picture: null, caption: true },
] as const;
const HOVERS = (['none', ...HOVER_EFFECTS] as const).map((h) => ({
  value: h,
  label: h === 'none' ? 'None' : HOVER_LABELS[h],
  picture: null,
  caption: true,
}));

export function MotionControls({ editor }: { editor: PropEditor }) {
  const { node, set } = editor;
  const a = node.props.anim;
  const theme = themeAnimTiming(editor.site.theme);
  // Every change plays it once on the canvas, once the canvas has drawn it (animation.md "The editor and Preview").
  const change = (anim: SiteAnim | undefined) => {
    // An entrance takes the theme's reveal off: the two would play at once.
    set(anim && node.props.reveal === 'theme' ? { anim, reveal: undefined } : { anim });
    if (anim) playAfterEdit(node.id);
  };
  const patch = (p: Partial<SiteAnim>) => {
    if (!a) return;
    const next = { ...a, ...p } as Record<string, unknown>;
    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
    change(next as SiteAnim);
  };
  const hovers = HOVER_TYPES.includes(node.type);
  // The theme's reveal or the node's own entrance, never both: each turns the other off (animation.md "The model").
  const reveals = node.props.reveal === 'theme';
  const still = editor.site.theme.motion === 'none';
  const revealHint = `Rises in with the theme's Motion, so the whole site moves alike.${
    still
      ? " Still while the theme's Motion is None. Choose one in Style."
      : reveals
        ? ' Choosing an Entrance turns it off.'
        : a
          ? ' Turning it on replaces the Entrance.'
          : ''
  }`;
  const setReveal = (on: boolean) => {
    set(on ? { reveal: 'theme', anim: undefined } : { reveal: undefined });
    if (on) playAfterEdit(node.id);
  };
  return (
    <PanelSection
      title="Motion"
      aside={
        a || reveals ? (
          <Tooltip label="Play on the canvas">
            <button
              type="button"
              data-motion-play
              onClick={() => playOnCanvas(node.id)}
              className="-my-1 flex h-6 cursor-pointer items-center gap-1 rounded-md px-1.5 text-xs font-semibold text-brand-700 outline-none transition-colors duration-micro hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none dark:text-brand-300 dark:hover:bg-brand-400/10"
            >
              <PlayIcon />
              Play
            </button>
          </Tooltip>
        ) : null
      }
    >
      <style>{GLYPH_CSS}</style>
      <SwitchField label="Theme Reveal" hint={revealHint} checked={reveals} onChange={setReveal} />
      <Field label="Entrance" inside>
        <PictureChoice
          inside="Entrance"
          label="Entrance"
          tall
          columns={4}
          value={a?.effect ?? 'none'}
          options={EFFECT_OPTIONS}
          onChange={(effect) => change(effect === 'none' ? undefined : { ...(a ?? {}), effect })}
        />
      </Field>
      {a ? (
        <>
          <Field
            label="Duration"
            readout={
              a.duration === undefined
                ? { name: seconds(theme.duration), detail: 'Theme' }
                : { name: seconds(a.duration) }
            }
          >
            <StepSlider
              label="Duration"
              value={nearest(DURATIONS, a.duration ?? theme.duration)}
              steps={DURATIONS}
              onChange={(duration) => patch({ duration })}
            />
          </Field>
          <Field label="Delay" readout={{ name: a.delay ? seconds(a.delay) : 'None' }}>
            <StepSlider
              label="Delay"
              value={nearest(DELAYS, a.delay ?? 0)}
              steps={DELAYS}
              onChange={(delay) => patch({ delay: delay || undefined })}
            />
          </Field>
          <Field label="Easing" inside>
            <PictureChoice
              inside="Easing"
              label="Easing"
              value={a.easing ?? 'theme'}
              options={EASING_OPTIONS}
              onChange={(e) => patch({ easing: e === 'theme' ? undefined : e })}
            />
          </Field>
          <Field label="Plays" inside>
            <PictureChoice
              inside="Plays"
              label="Plays"
              value={a.repeat ? 'every' : 'once'}
              options={PLAYS}
              onChange={(v) => patch({ repeat: v === 'every' ? true : undefined })}
            />
          </Field>
          {STAGGER_TYPES.includes(node.type) ? (
            <>
              <SwitchField
                label="Stagger Children"
                hint="Each child plays in turn, so a grid cascades."
                checked={a.stagger !== undefined}
                onChange={(on) => patch({ stagger: on ? FIRST_STEP : undefined })}
              />
              {a.stagger !== undefined ? (
                <Field label="Step" readout={{ name: `${a.stagger} ms` }}>
                  <StepSlider
                    label="Step"
                    value={nearest(STEPS, a.stagger)}
                    steps={STEPS}
                    onChange={(stagger) => patch({ stagger })}
                  />
                </Field>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}
      {hovers ? (
        <Field label="Hover" inside>
          <PictureChoice
            inside="Hover"
            label="Hover"
            value={node.props.hover ?? 'none'}
            options={HOVERS}
            onChange={(h) => set({ hover: h === 'none' ? undefined : h })}
          />
        </Field>
      ) : null}
    </PanelSection>
  );
}
