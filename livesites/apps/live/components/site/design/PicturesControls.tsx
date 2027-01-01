'use client';
// How a section's pictures sit in their frames, in the Design panel (docs/specs/004-interface-design/site-editor.md
// "Right panel", Pictures; section-library.md "Pictures, whole or filling"): the section's Show, Shape and, in Showcase,
// Size, for every picture in it; and one picture's own Show, the part kept when it fills its frame, and Shape, with Use
// the Section's Choice. All of it is Desktop's base, the same at every size.
import { useState } from 'react';
import { lucideX } from '@liveworkspace/icons/lucide';
import { Callout } from '@liveworkspace/ui/callout';
import { Button, Tooltip, lucideGlyph } from '@livesites/ui';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import {
  BG_FOCI,
  DEFAULT_PICTURE_SIZE,
  PICTURE_SHAPES_OFFERED,
  framedPictures,
  framedTree,
  pictureSizeOf,
  type BgFocus,
  type FramedNode,
  type PictureShow,
  type PicturesLook,
  type SiteNode,
  type SiteSection,
} from '@livesites/design/site';
import { track } from '@/lib/telemetry';
import type { PropEditor } from '../SiteDesignPanel';
import { useShownPicture } from '../pictures/site-pictures';
import { PanelSection } from '../site-ui';
import { Field, PictureChoice } from './fields';
import { FOCUS_LABEL } from './focus-label';
import { AspectGlyph } from './glyphs';
import { StepSlider, stepReadout } from './StepSlider';

const Close = lucideGlyph(lucideX, 14);

const HINT = 'text-[11px] leading-snug text-slate-600 dark:text-slate-400';

/** A picture inside its frame with room round it, a frame of the picture's own shape, or one it fills. */
function ShowGlyph({ show }: { show: PictureShow }) {
  const frame = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 } as const;
  return (
    <svg viewBox="0 0 52 34" className="h-8 w-full max-w-[50px]" aria-hidden>
      {show === 'whole' ? (
        <>
          <rect x="1" y="1" width="50" height="32" rx="4" {...frame} />
          <rect x="9" y="8" width="34" height="18" rx="2" fill="currentColor" opacity="0.5" />
        </>
      ) : show === 'own' ? (
        <>
          <rect x="1" y="1" width="50" height="32" rx="4" {...frame} strokeDasharray="3 3" />
          <rect x="1" y="7" width="50" height="20" rx="2" fill="currentColor" opacity="0.5" />
        </>
      ) : (
        <>
          <rect x="1" y="1" width="50" height="32" rx="4" fill="currentColor" opacity="0.2" />
          <rect x="1" y="1" width="50" height="32" rx="4" {...frame} />
          <path d="M1.5 27 15 14l11 11 8-8 16.5 14" {...frame} strokeLinejoin="round" />
          <circle cx="38" cy="10" r="3" {...frame} />
        </>
      )}
    </svg>
  );
}

const SHOWS = [
  { value: 'whole', label: 'Whole' },
  { value: 'own', label: 'Own Shape' },
  { value: 'fill', label: 'Fill' },
] as const;

const AUTO = 'auto';
const SHAPE_NAME: Record<(typeof PICTURE_SHAPES_OFFERED)[number], string> = {
  '1/1': 'Square',
  '4/3': '4:3',
  '4/5': 'Tall',
  '16/9': 'Wide',
  '21/9': 'Banner',
};
const SHAPES = [
  {
    value: AUTO,
    label: 'Auto',
    picture: <span className="text-[10px] font-medium leading-none tracking-tight">Auto</span>,
  },
  ...PICTURE_SHAPES_OFFERED.map((s) => ({
    value: s as string,
    label: SHAPE_NAME[s],
    picture: <AspectGlyph aspect={s} />,
  })),
];

function ShapeChoice({
  value,
  onChange,
}: {
  value: string | undefined;
  onChange: (shape: string | undefined) => void;
}) {
  return (
    <Field label="Shape" inside>
      <PictureChoice
        inside="Shape"
        label="Shape"
        value={value ?? AUTO}
        options={SHAPES}
        onChange={(v) => onChange(v === AUTO ? undefined : v)}
      />
    </Field>
  );
}

const SIZES = [
  { value: '480', label: 'Small', detail: '480 px' },
  { value: '720', label: 'Medium', detail: '720 px' },
  { value: '960', label: 'Large', detail: '960 px' },
  { value: 'full', label: 'Full', detail: 'the section’s width' },
];

const changed = () => track('Element', 'Changed', 'SitePictures');

/** A selected Work, Gallery, Features or Hero section's Pictures; nothing for one with no picture. */
export function PicturesControls({
  section,
  editor,
}: {
  section: SiteSection;
  /** The section's root at Desktop. */
  editor: PropEditor;
}) {
  const pictures = framedPictures(section, editor.node);
  if (!pictures.length) return null;
  const look = editor.props.pictures;
  const set = (patch: PicturesLook) => {
    const next: PicturesLook = { ...look, ...patch };
    if (next.shape === undefined) delete next.shape;
    editor.set({ pictures: Object.keys(next).length ? next : undefined });
    changed();
  };
  const stills = pictures.filter((n) => !n.props.media);
  const own = stills.filter((n) => n.props.src);
  const differ = pictures.filter((n) => n.props.show || n.props.shape).length;
  // A link's share picture is whole with no choice made (section-library.md "A link's share picture").
  const shares = framedPictures(section, framedTree(editor.node, section.variant)).filter(
    (n: FramedNode) => n.share,
  ).length;
  // A Work section saved before there was a choice keeps its cut pictures, and says so.
  const cut = section.kind === 'work' && !look?.show && own.length > shares;
  const show = look?.show ?? (shares && shares === own.length ? 'whole' : 'fill');
  const size = pictureSizeOf(look ?? {}, section.variant);
  const step = String(size ?? DEFAULT_PICTURE_SIZE);
  // A frame of the picture's own shape takes no other; a video beside it still does.
  const shaped = show !== 'own' || !stills.length || stills.length < pictures.length;
  const notes = [
    shaped ? 'Auto is the layout’s own shape.' : null,
    stills.length && !own.length ? 'Built-in pictures always fill; your own follow this.' : null,
    shares ? 'A link’s share picture keeps its own size until you choose a Shape or Size.' : null,
    differ
      ? `${differ} ${differ === 1 ? 'picture has its' : 'pictures have their'} own choice.`
      : null,
  ].filter(Boolean);
  return (
    <PanelSection title="Pictures">
      {cut ? (
        <div data-pictures-cut className="mb-3">
          <Callout
            tone="warning"
            action={{ label: 'Show Whole', onSelect: () => set({ show: 'whole' }) }}
          >
            Edges of pictures may be cut off.
          </Callout>
        </div>
      ) : null}
      {stills.length ? (
        <Field label="Show" inside>
          <PictureChoice
            label="Show"
            tall
            value={show}
            options={SHOWS.map((o) => ({
              ...o,
              caption: true,
              picture: <ShowGlyph show={o.value} />,
            }))}
            onChange={(v) => set({ show: v })}
          />
        </Field>
      ) : null}
      {shaped ? <ShapeChoice value={look?.shape} onChange={(shape) => set({ shape })} /> : null}
      {size ? (
        <Field label="Size" readout={stepReadout(SIZES, step)}>
          <StepSlider
            label="Size"
            value={step}
            steps={SIZES}
            onChange={(v) =>
              set({ size: v === 'full' ? 'full' : (Number(v) as PicturesLook['size']) })
            }
          />
        </Field>
      ) : null}
      {notes.length ? <p className={HINT}>{notes.join(' ')}</p> : null}
    </PanelSection>
  );
}

/** A frame's width over its height, from its shape ("16/9"); null for one of the picture's own. */
export function shapeRatio(aspect: string | undefined): number | null {
  const [w, h] = (aspect ?? '4/3').split('/').map(Number);
  return w && h ? w / h : null;
}

/** The part of a picture its frame shows, in per cent of the picture, when it fills it and keeps `focus`. */
export function keptPart(picture: number, frame: number, focus: BgFocus) {
  const at = BG_FOCI.indexOf(focus);
  const width = Math.min(1, frame / picture) * 100;
  const height = Math.min(1, picture / frame) * 100;
  return {
    left: ((100 - width) * (at % 3)) / 2,
    top: ((100 - height) * Math.floor(at / 3)) / 2,
    width,
    height,
  };
}

/** The frame as the canvas draws it (a layout may stretch it to the words beside it), else its shape's. */
function frameRatio(nodeId: string, aspect: string | undefined): number | null {
  for (const host of document.querySelectorAll('[data-site-frame]')) {
    const el = host.shadowRoot?.querySelector(`[data-node="${CSS.escape(nodeId)}"]`);
    const box = el?.getBoundingClientRect();
    if (box?.width && box.height) return box.width / box.height;
  }
  return shapeRatio(aspect);
}

const STEPS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const third = (n: number) => Math.max(0, Math.min(2, n));

/** The picture with nine places over it: the one pressed is kept in view, and what its frame cuts is faded. */
function KeepInView({
  node,
  aspect,
  value,
  onChange,
}: {
  node: SiteNode;
  /** The shape its frame is drawn with. */
  aspect: string | undefined;
  value: BgFocus;
  onChange: (focus: BgFocus) => void;
}) {
  const ownerId = useOptionalEditorContext()?.selfParticipant?.id ?? null;
  const shown = useShownPicture(ownerId, node.props.src);
  // The picture's shape and its frame's, known once it has loaded.
  const [seen, setSeen] = useState<{ src: string; ratio: number } | null>(null);
  const ratio = seen && seen.src === shown ? seen.ratio : null;
  if (!shown) return null;
  const frame = ratio ? frameRatio(node.id, aspect) : null;
  const part = ratio && frame ? keptPart(ratio, frame, value) : null;
  const cuts = part && (part.width < 98 || part.height < 98);
  const at = BG_FOCI.indexOf(value);
  const move = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    const next = third(Math.floor(at / 3) + step[1]) * 3 + third((at % 3) + step[0]);
    if (next === at) return;
    e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
    onChange(BG_FOCI[next]!);
  };
  return (
    <Field label="Keep in View" inside>
      <div className="relative overflow-hidden rounded-lg bg-slate-200 dark:bg-slate-800">
        <img
          src={shown}
          alt=""
          className="block w-full"
          onLoad={(e) => {
            const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
            if (w && h) setSeen({ src: shown, ratio: w / h });
          }}
        />
        {part && cuts ? (
          <span
            aria-hidden
            data-kept-part
            className="absolute rounded-lg shadow-[0_0_0_999px_rgba(2,6,23,0.6)] outline-2 -outline-offset-2 outline-brand-500 transition-[left,top] duration-micro motion-reduce:transition-none dark:outline-brand-400"
            style={{
              left: `${part.left}%`,
              top: `${part.top}%`,
              width: `${part.width}%`,
              height: `${part.height}%`,
            }}
          />
        ) : null}
        <div
          role="radiogroup"
          aria-label="Keep in View"
          onKeyDown={move}
          className="absolute inset-0 grid grid-cols-3 grid-rows-3"
        >
          {BG_FOCI.map((f) => (
            <Tooltip key={f} label={FOCUS_LABEL[f]}>
              <button
                type="button"
                role="radio"
                aria-checked={f === value}
                aria-label={FOCUS_LABEL[f]}
                tabIndex={f === value ? 0 : -1}
                onClick={() => onChange(f)}
                className="group/dot grid cursor-pointer place-items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-slate-900 focus-visible:outline-solid"
              >
                <span
                  className={`rounded-full ring-1 ring-slate-900/30 transition-transform duration-micro group-active/dot:scale-90 motion-reduce:transition-none ${
                    f === value
                      ? 'size-3.5 border-2 border-white bg-brand-600 dark:bg-brand-400'
                      : 'size-2.5 bg-white group-hover/dot:scale-140'
                  }`}
                />
              </button>
            </Tooltip>
          ))}
        </div>
      </div>
      <p className={`mt-1.5 ${HINT}`}>
        {part && !cuts
          ? 'All of it fits its frame here. Press the part to keep where it doesn’t.'
          : 'Press the part to keep. The faded side is cut off.'}
      </p>
    </Field>
  );
}

/** What one picture's Frame needs of the section it is in. */
export type InSection = {
  look: PicturesLook | undefined;
  /** The picture as its section draws it (framedTree). */
  drawn: SiteNode;
};

/** One picture's own Show, part kept and Shape, in a section with a choice for all of them. */
export function PictureFrame({ base, within }: { base: PropEditor; within: InSection }) {
  const { node, props: p } = base;
  const still = !p.media && !!p.src;
  const whole = p.fit === 'contain' || (within.drawn as FramedNode).share;
  const show = p.show ?? within.look?.show ?? (whole ? 'whole' : 'fill');
  const set: PropEditor['set'] = (patch) => {
    base.set(patch);
    changed();
  };
  const differs = !!(p.show || p.shape || p.focus);
  return (
    <>
      {still ? (
        <Field label="Show" inside>
          <PictureChoice
            inside="Show"
            label="Show"
            tall
            value={show}
            options={SHOWS.map((o) => ({
              ...o,
              caption: true,
              picture: <ShowGlyph show={o.value} />,
            }))}
            onChange={(v) => set({ show: v })}
          />
        </Field>
      ) : null}
      {still && show === 'fill' ? (
        <KeepInView
          node={node}
          aspect={within.drawn.props.aspect}
          value={p.focus ?? 'center'}
          onChange={(focus) => set({ focus: focus === 'center' ? undefined : focus })}
        />
      ) : null}
      {still && show === 'own' ? null : (
        <ShapeChoice value={p.shape} onChange={(shape) => set({ shape })} />
      )}
      {differs ? (
        <Button
          size="sm"
          variant="secondary"
          className="mb-3 min-h-11 w-full last:mb-0 md:min-h-8"
          onClick={() => set({ show: undefined, shape: undefined, focus: undefined })}
        >
          <Close />
          Use the Section’s Choice
        </Button>
      ) : null}
    </>
  );
}
