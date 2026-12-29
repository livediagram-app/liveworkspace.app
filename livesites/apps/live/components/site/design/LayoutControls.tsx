'use client';
// A group's or section's Layout (site-editor.md "Right panel"): Direction as pictures, then every size a slider
// (Columns, Gap, Padding, a section's Spacing and Width, Corners), the step read out in its label row. A row's Reverse
// Order and a row's or grid's Equal Heights wait under More Layout. At Phone, On Phone.
import {
  SECTION_SPACINGS,
  sectionSpacingPx,
  spacePx,
  type Breakpoint,
  type NodeProps,
} from '@livesites/design/site';
import { SegmentedRadio } from '@liveworkspace/workbench/components/primitives/SegmentedRadio';
import type { PropEditor } from '../SiteDesignPanel';
import { PanelSection } from '../site-ui';
import { Field, MoreOptions, PictureChoice, SwitchField } from './fields';
import { GridGlyph, RowGlyph, StackGlyph } from './glyphs';
import { StepSlider, stepReadout, type Step } from './StepSlider';

type Space = NonNullable<NodeProps['gap']>;
const SPACES: { value: Space; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'xs', label: 'XS' },
  { value: 'sm', label: 'S' },
  { value: 'md', label: 'M' },
  { value: 'lg', label: 'L' },
  { value: 'xl', label: 'XL' },
  { value: '2xl', label: '2XL' },
];

/** The space steps with their px at `bp`. */
const spaceSteps = (bp: Breakpoint): Step<Space>[] =>
  SPACES.map((s) => ({ ...s, detail: `${spacePx(s.value, bp)}px` }));

const CONTENT_WIDTH_STEPS = [
  { value: 'narrow', label: 'Narrow', detail: '720px' },
  { value: 'normal', label: 'Normal', detail: '1120px' },
  { value: 'wide', label: 'Wide', detail: '1280px' },
  { value: 'wider', label: 'Wider', detail: '1600px' },
  // Never flush to the edge (Thomas, 2026-12-28: "always keep a little"): a small gutter scaled to the frame.
  { value: 'full', label: 'Full', detail: 'Near Edge' },
] as const;

const CORNER_STEPS = [
  { value: 'none', label: 'Square' },
  { value: 'theme', label: 'Theme' },
  { value: 'pill', label: 'Pill' },
] as const;

const COLUMN_STEPS = [1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }));

const DIRECTIONS = [
  { value: 'column', label: 'Stack', picture: <StackGlyph /> },
  { value: 'row', label: 'Side by Side', picture: <RowGlyph /> },
  { value: 'grid', label: 'Grid', picture: <GridGlyph /> },
] as const;

/** A group turned into a grid starts with a column for each thing it holds, two to three: a card's icon and words
 *  sit side by side in two, never one beside an empty column. */
export const gridColumnsFor = (node: { children?: readonly unknown[] }) =>
  Math.max(2, Math.min(3, node.children?.length ?? 3));

/** A slider Field: the label row reads out the step. */
function SliderField<T extends string | number>({
  label,
  k,
  editor,
  value,
  steps,
  onChange,
}: {
  label: string;
  k: keyof NodeProps | (keyof NodeProps)[];
  editor: PropEditor;
  value: T;
  steps: readonly Step<T>[];
  onChange: (v: T) => void;
}) {
  return (
    <Field label={label} k={k} editor={editor} readout={stepReadout(steps, value)}>
      <StepSlider label={label} value={value} steps={steps} onChange={onChange} />
    </Field>
  );
}

/** On Phone (a row's or grid's layout on a phone): Stack, Swipe Row or Two Up. `title` names the row a whole
 *  section's setting is for. */
function OnPhone({ editor, title }: { editor: PropEditor; title?: string }) {
  return (
    <Field label="On Phone" k="phoneLayout" editor={editor}>
      {title ? (
        <p className="-mt-0.5 mb-1.5 text-[11px] text-slate-500 dark:text-slate-400">{title}</p>
      ) : null}
      <SegmentedRadio
        label="On Phone"
        value={editor.props.phoneLayout ?? 'stack'}
        options={[
          { id: 'stack', label: 'Stack' },
          { id: 'swipe', label: 'Swipe Row' },
          { id: 'two-up', label: 'Two Up' },
        ]}
        onChange={(v) => editor.set({ phoneLayout: v })}
      />
    </Field>
  );
}

export function LayoutControls({ editor, main }: { editor: PropEditor; main?: PropEditor | null }) {
  const { node, props: p, set, bp } = editor;
  const stack = node.type === 'stack';
  const direction = p.direction ?? 'column';
  return (
    <PanelSection title="Layout">
      {stack ? (
        <Field
          label="Direction"
          k={['direction', 'columns']}
          editor={editor}
          readout={{ name: DIRECTIONS.find((d) => d.value === direction)!.label }}
        >
          <PictureChoice
            label="Direction"
            value={direction}
            options={DIRECTIONS}
            onChange={(v) =>
              set({
                direction: v,
                ...(v === 'grid' && !p.columns ? { columns: gridColumnsFor(node) } : {}),
              })
            }
          />
        </Field>
      ) : null}
      {stack && direction === 'grid' ? (
        <SliderField
          label="Columns"
          k="columns"
          editor={editor}
          value={p.columns ?? 3}
          steps={COLUMN_STEPS}
          onChange={(v) => set({ columns: v })}
        />
      ) : null}
      {stack && direction !== 'column' && bp === 'phone' ? <OnPhone editor={editor} /> : null}
      {node.type === 'section' && main && bp === 'phone' ? (
        <OnPhone
          editor={main}
          title={`Lays out its ${(main.node.name ?? 'row').toLowerCase()} on a phone.`}
        />
      ) : null}
      <SliderField
        label="Gap"
        k="gap"
        editor={editor}
        value={p.gap ?? (node.type === 'section' ? 'xl' : 'md')}
        steps={spaceSteps(bp)}
        onChange={(v) => set({ gap: v })}
      />
      {node.type === 'section' ? (
        <>
          <SliderField
            label="Spacing"
            k="spacing"
            editor={editor}
            value={p.spacing ?? 'normal'}
            steps={SECTION_SPACINGS.map((v) => ({
              value: v,
              label: v[0]!.toUpperCase() + v.slice(1),
              detail: `${sectionSpacingPx(v, bp)}px`,
            }))}
            onChange={(v) => set({ spacing: v })}
          />
          <SliderField
            label="Width"
            k="width"
            editor={editor}
            value={p.width ?? 'normal'}
            steps={CONTENT_WIDTH_STEPS}
            onChange={(v) => set({ width: v })}
          />
        </>
      ) : (
        <SliderField
          label="Padding"
          k="padding"
          editor={editor}
          value={p.padding ?? 'none'}
          steps={spaceSteps(bp)}
          onChange={(v) => set({ padding: v })}
        />
      )}
      <SliderField
        label="Corners"
        k="radius"
        editor={editor}
        value={p.radius ?? 'none'}
        steps={CORNER_STEPS}
        onChange={(v) => set({ radius: v })}
      />
      {stack && direction !== 'column' ? (
        <MoreOptions label="More Layout">
          {direction === 'row' ? (
            <SwitchField
              label="Reverse Order"
              hint="Draws the last item first, as alternating rows do."
              k="reverse"
              editor={editor}
              checked={p.reverse === true}
              onChange={(v) => set({ reverse: v || undefined })}
            />
          ) : null}
          <SwitchField
            label="Equal Heights"
            hint="Every item as tall as the tallest."
            k="equalHeight"
            editor={editor}
            checked={p.equalHeight === true}
            onChange={(v) => set({ equalHeight: v || undefined })}
          />
        </MoreOptions>
      ) : null}
    </PanelSection>
  );
}
