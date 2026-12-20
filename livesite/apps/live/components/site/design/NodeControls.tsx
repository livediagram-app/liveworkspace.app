'use client';
// The Design panel's settings for one node at one breakpoint (site-editor.md "Design panel"): only those that apply to
// its type. Each row shows a dot and Reset to Desktop when the shown breakpoint has its own value. Colours are the
// site's palette roles, sizes its text styles and space steps, so a site stays on its theme.
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { isComposingKey } from '@liveworkspace/ui';
import {
  ART_KINDS,
  PALETTE_ROLES,
  PALETTE_ROLE_LABELS,
  SECTION_SPACINGS,
  TEXT_STYLE_OPTIONS,
  type ColourRef,
  type NodeProps,
} from '@livesite/design/site';
import type { PropEditor } from '../SiteDesignPanel';
import { PanelSection } from '../site-ui';
import { LinkField } from './LinkField';

type Choice<T> = { value: T; label: string };

function Row({
  label,
  k,
  editor,
  children,
}: {
  label: string;
  k: keyof NodeProps | (keyof NodeProps)[];
  editor: PropEditor;
  children: ReactNode;
}) {
  const keys = Array.isArray(k) ? k : [k];
  const own = editor.bp !== 'desktop' && keys.some((x) => editor.overridden.has(x));
  return (
    <div className="mb-3 last:mb-0">
      <div className="mb-1.5 flex items-center gap-1.5">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</span>
        {own ? (
          <>
            <span
              role="img"
              className="h-1.5 w-1.5 rounded-full bg-cyan-600"
              aria-label="Own setting here"
            />
            <span className="flex-1" />
            <button
              type="button"
              className="cursor-pointer text-xs font-medium text-cyan-700 hover:underline dark:text-cyan-300"
              onClick={() => keys.forEach((x) => editor.overridden.has(x) && editor.reset(x))}
            >
              Reset to Desktop
            </button>
          </>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function Segments<T extends string | number | boolean>({
  value,
  options,
  onChange,
  label,
}: {
  value: T | undefined;
  options: Choice<T>[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex flex-wrap gap-0.5 rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`touch-target-y relative flex h-7 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded px-2 text-xs font-medium ${
              on
                ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-200'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const FIELD =
  'w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

/** A typed setting that changes the canvas as it is typed and is one undo step for the whole edit
 *  (PropEditor.live): Escape puts it back, Enter in a one-line field ends it. It follows a change made elsewhere (an
 *  undo, a peer, the canvas's own typing) while it is not being typed into. */
function LiveText({
  value,
  field,
  editor,
  base,
  rows,
  label,
  placeholder,
  toValue,
  inputMode,
}: {
  value: string;
  field: keyof NodeProps;
  editor: PropEditor;
  base?: boolean;
  rows?: number;
  label: string;
  placeholder?: string;
  toValue?: (typed: string) => NodeProps;
  inputMode?: 'numeric';
}) {
  const [draft, setDraft] = useState(value);
  const typing = useRef<{ start: string; draft: string } | null>(null);
  useEffect(() => {
    if (!typing.current) setDraft(value);
  }, [value]);
  // A field taken away mid-edit (the selection moved on) ends its edit as it stands.
  const end = useLatest(editor.live.end);
  useEffect(
    () => () => {
      const t = typing.current;
      if (t) end.current(field, t.draft === t.start);
    },
    [field, end],
  );
  const common = {
    'aria-label': label,
    value: draft,
    placeholder,
    inputMode,
    className: rows ? `${FIELD} resize-y` : FIELD,
    onFocus: () => {
      typing.current = { start: value, draft: value };
    },
    onChange: (e: { currentTarget: { value: string } }) => {
      const next = e.currentTarget.value;
      setDraft(next);
      typing.current = { start: typing.current?.start ?? value, draft: next };
      editor.live.set(field, toValue ? toValue(next) : { [field]: next }, base);
    },
    onBlur: () => {
      const t = typing.current;
      typing.current = null;
      if (t) editor.live.end(field, t.draft === t.start);
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      if (isComposingKey(e.nativeEvent)) return;
      if (e.key === 'Escape') {
        // Back to how it was when typing began, and out of the field: one Escape, nothing left behind.
        e.stopPropagation();
        const t = typing.current;
        typing.current = null;
        if (t) {
          setDraft(t.start);
          editor.live.cancel(field);
        }
        e.currentTarget.blur();
      } else if (e.key === 'Enter' && !rows) {
        e.currentTarget.blur();
      }
    },
  };
  return rows ? <textarea rows={rows} {...common} /> : <input {...common} />;
}

const SELECT =
  'w-full cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

function Swatches({
  value,
  onChange,
  editor,
  label,
}: {
  value: ColourRef | undefined;
  onChange: (v: ColourRef | undefined) => void;
  editor: PropEditor;
  label: string;
}) {
  const palette = editor.site.theme.palette;
  const current = value && 'token' in value ? value.token : null;
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      <button
        type="button"
        role="radio"
        aria-checked={!value}
        onClick={() => onChange(undefined)}
        className={`flex h-8 cursor-pointer items-center rounded-full border px-2.5 text-xs font-medium ${
          !value
            ? 'border-cyan-600 text-cyan-800 dark:text-cyan-200'
            : 'border-slate-200 text-slate-500 dark:border-slate-700'
        }`}
      >
        <span className="text-optical-line">Auto</span>
      </button>
      {PALETTE_ROLES.map((role) => (
        <button
          key={role}
          type="button"
          role="radio"
          aria-checked={current === role}
          aria-label={PALETTE_ROLE_LABELS[role]}
          onClick={() => onChange({ token: role })}
          className={`h-8 w-8 cursor-pointer rounded-full border border-slate-900/10 ${
            current === role ? 'ring-2 ring-cyan-600 ring-offset-2 dark:ring-offset-slate-900' : ''
          }`}
          style={{ background: palette[role] }}
        />
      ))}
    </div>
  );
}

const SPACES: Choice<NonNullable<NodeProps['gap']>>[] = [
  { value: 'none', label: 'None' },
  { value: 'xs', label: 'XS' },
  { value: 'sm', label: 'S' },
  { value: 'md', label: 'M' },
  { value: 'lg', label: 'L' },
  { value: 'xl', label: 'XL' },
  { value: '2xl', label: '2XL' },
];

const ALIGN: Choice<'start' | 'center' | 'end'>[] = [
  { value: 'start', label: 'Start' },
  { value: 'center', label: 'Centre' },
  { value: 'end', label: 'End' },
];

/** On Phone (a row's or grid's layout on a phone): Stack, Swipe Row or Two Up. `title` names the row a whole
 *  section's setting is for. */
function OnPhone({ editor, title }: { editor: PropEditor; title?: string }) {
  return (
    <Row label="On Phone" k="phoneLayout" editor={editor}>
      {title ? (
        <p className="-mt-1 mb-1.5 text-xs text-slate-500 dark:text-slate-400">{title}</p>
      ) : null}
      <Segments
        label="On Phone"
        value={editor.props.phoneLayout ?? 'stack'}
        options={[
          { value: 'stack', label: 'Stack' },
          { value: 'swipe', label: 'Swipe Row' },
          { value: 'two-up', label: 'Two Up' },
        ]}
        onChange={(v) => editor.set({ phoneLayout: v })}
      />
    </Row>
  );
}

export function NodeControls({ editor, main }: { editor: PropEditor; main?: PropEditor | null }) {
  const { node, props: p, set } = editor;
  const box = node.type === 'stack' || node.type === 'section';
  return (
    <>
      {node.type === 'text' || node.type === 'button' || node.type === 'link' ? (
        <PanelSection title="Words">
          <Row label="Text" k="text" editor={editor}>
            {/* Words are the page's at every size: they go to Desktop's base, never an override. */}
            <LiveText
              key={node.id}
              label="Text"
              field="text"
              base
              value={node.props.text ?? ''}
              rows={node.type === 'text' ? 3 : 1}
              editor={editor}
            />
          </Row>
          {node.type === 'text' ? (
            <>
              <Row label="Style" k="textStyle" editor={editor}>
                <select
                  className={SELECT}
                  value={p.textStyle ?? 'body'}
                  onChange={(e) =>
                    set({ textStyle: e.currentTarget.value as NodeProps['textStyle'] })
                  }
                >
                  {TEXT_STYLE_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Row>
              <Row label="Align" k="textAlign" editor={editor}>
                <Segments
                  label="Align"
                  value={p.textAlign ?? 'start'}
                  options={ALIGN}
                  onChange={(v) => set({ textAlign: v })}
                />
              </Row>
            </>
          ) : null}
          {node.type === 'button' ? (
            <Row label="Look" k="variant" editor={editor}>
              <Segments
                label="Look"
                value={p.variant ?? 'primary'}
                options={[
                  { value: 'primary', label: 'Filled' },
                  { value: 'secondary', label: 'Outline' },
                  { value: 'ghost', label: 'Plain' },
                ]}
                onChange={(v) => set({ variant: v })}
              />
            </Row>
          ) : null}
          {node.type !== 'text' ? (
            <Row label="Goes To" k="link" editor={editor}>
              <LinkField site={editor.site} value={p.link} onChange={(link) => set({ link })} />
            </Row>
          ) : null}
        </PanelSection>
      ) : null}
      {node.type === 'image' ? (
        <PanelSection title="Picture">
          <Row label="Picture Address" k="src" editor={editor}>
            <LiveText
              key={`${node.id}:${editor.bp}`}
              label="Picture Address"
              field="src"
              value={p.src ?? ''}
              placeholder="https://"
              editor={editor}
              toValue={(v) => ({ src: v.trim() || undefined })}
            />
          </Row>
          <Row label="Description" k="alt" editor={editor}>
            <LiveText
              key={`${node.id}:${editor.bp}`}
              label="Description"
              field="alt"
              value={p.alt ?? ''}
              placeholder="What the picture shows"
              editor={editor}
              toValue={(v) => ({ alt: v.trim() ? v : undefined })}
            />
          </Row>
          {!p.src ? (
            <Row label="Art" k="art" editor={editor}>
              <select
                className={SELECT}
                value={p.art ?? 'blob'}
                onChange={(e) => set({ art: e.currentTarget.value as NodeProps['art'] })}
              >
                {ART_KINDS.map((a) => (
                  <option key={a} value={a}>
                    {a[0]!.toUpperCase() + a.slice(1)}
                  </option>
                ))}
              </select>
            </Row>
          ) : null}
          <Row label="Size" k="fit" editor={editor}>
            <Segments
              label="Size"
              value={p.fit ?? 'cover'}
              options={[
                { value: 'cover', label: 'Fill' },
                { value: 'contain', label: 'Fit' },
              ]}
              onChange={(v) => set({ fit: v })}
            />
          </Row>
          <Row label="Width" k="imageWidth" editor={editor}>
            <Segments
              label="Width"
              value={p.imageWidth ? 'fixed' : 'full'}
              options={[
                { value: 'full', label: 'Full Width' },
                { value: 'fixed', label: 'Fixed' },
              ]}
              onChange={(v) =>
                set({ imageWidth: v === 'fixed' ? (p.imageWidth ?? 320) : undefined })
              }
            />
            {p.imageWidth ? (
              <label className="mt-1.5 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span className="shrink-0">Width in Pixels</span>
                <LiveText
                  key={`${node.id}:${editor.bp}`}
                  label="Width in Pixels"
                  field="imageWidth"
                  value={String(p.imageWidth)}
                  editor={editor}
                  inputMode="numeric"
                  toValue={(v) => {
                    const n = Math.round(Number(v));
                    return Number.isFinite(n) && n >= 24 ? { imageWidth: Math.min(1280, n) } : {};
                  }}
                />
              </label>
            ) : null}
          </Row>
          <Row label="Shape" k="aspect" editor={editor}>
            <Segments
              label="Shape"
              value={p.aspect ?? '4/3'}
              options={[
                { value: 'auto', label: 'Original' },
                { value: '1/1', label: 'Square' },
                { value: '4/3', label: '4:3' },
                { value: '4/5', label: 'Tall' },
                { value: '16/9', label: 'Wide' },
                { value: '21/9', label: 'Banner' },
              ]}
              onChange={(v) => set({ aspect: v })}
            />
          </Row>
        </PanelSection>
      ) : null}
      {box ? (
        <PanelSection title="Layout">
          {node.type === 'stack' ? (
            <Row label="Direction" k={['direction', 'columns']} editor={editor}>
              <Segments
                label="Direction"
                value={p.direction ?? 'column'}
                options={[
                  { value: 'column', label: 'Stack' },
                  { value: 'row', label: 'Rows' },
                  { value: 'grid', label: 'Grid' },
                ]}
                onChange={(v) =>
                  set({ direction: v, ...(v === 'grid' && !p.columns ? { columns: 3 } : {}) })
                }
              />
            </Row>
          ) : null}
          {node.type === 'stack' && p.direction === 'grid' ? (
            <Row label="Columns" k="columns" editor={editor}>
              <Segments
                label="Columns"
                value={p.columns ?? 3}
                options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))}
                onChange={(v) => set({ columns: v })}
              />
            </Row>
          ) : null}
          {node.type === 'stack' && p.direction === 'row' ? (
            <Row label="Order" k="reverse" editor={editor}>
              <Segments
                label="Order"
                value={p.reverse === true}
                options={[
                  { value: false, label: 'As Listed' },
                  { value: true, label: 'Reversed' },
                ]}
                onChange={(v) => set({ reverse: v || undefined })}
              />
            </Row>
          ) : null}
          {node.type === 'stack' && p.direction !== 'column' ? (
            <Row label="Heights" k="equalHeight" editor={editor}>
              <Segments
                label="Heights"
                value={p.equalHeight === true}
                options={[
                  { value: false, label: 'Natural' },
                  { value: true, label: 'Equal' },
                ]}
                onChange={(v) => set({ equalHeight: v || undefined })}
              />
            </Row>
          ) : null}
          {node.type === 'stack' && p.direction !== 'column' && editor.bp === 'phone' ? (
            <OnPhone editor={editor} />
          ) : null}
          {node.type === 'section' && main && editor.bp === 'phone' ? (
            <OnPhone
              editor={main}
              title={`Lays out its ${(main.node.name ?? 'row').toLowerCase()} on a phone.`}
            />
          ) : null}
          <Row label="Gap" k="gap" editor={editor}>
            <Segments
              label="Gap"
              value={p.gap ?? (node.type === 'section' ? 'xl' : 'md')}
              options={SPACES}
              onChange={(v) => set({ gap: v })}
            />
          </Row>
          {node.type === 'section' ? (
            <>
              <Row label="Spacing" k="spacing" editor={editor}>
                <Segments
                  label="Spacing"
                  value={p.spacing ?? 'normal'}
                  options={SECTION_SPACINGS.map((v) => ({
                    value: v,
                    label: v[0]!.toUpperCase() + v.slice(1),
                  }))}
                  onChange={(v) => set({ spacing: v })}
                />
              </Row>
              <Row label="Width" k="width" editor={editor}>
                <Segments
                  label="Width"
                  value={p.width ?? 'normal'}
                  options={[
                    { value: 'narrow', label: 'Narrow' },
                    { value: 'normal', label: 'Normal' },
                    { value: 'wide', label: 'Wide' },
                    { value: 'full', label: 'Full' },
                  ]}
                  onChange={(v) => set({ width: v })}
                />
              </Row>
            </>
          ) : (
            <Row label="Padding" k="padding" editor={editor}>
              <Segments
                label="Padding"
                value={p.padding ?? 'none'}
                options={SPACES}
                onChange={(v) => set({ padding: v })}
              />
            </Row>
          )}
          <Row label="Background" k="background" editor={editor}>
            <Swatches
              label="Background"
              value={p.background}
              editor={editor}
              onChange={(v) => set({ background: v })}
            />
          </Row>
          <Row label="Corners" k="radius" editor={editor}>
            <Segments
              label="Corners"
              value={p.radius ?? 'none'}
              options={[
                { value: 'none', label: 'Square' },
                { value: 'theme', label: 'Theme' },
                { value: 'pill', label: 'Pill' },
              ]}
              onChange={(v) => set({ radius: v })}
            />
          </Row>
        </PanelSection>
      ) : null}
      {node.type === 'text' || node.type === 'icon' || box ? (
        <PanelSection title="Colour">
          <Row label="Text Colour" k="color" editor={editor}>
            <Swatches
              label="Text Colour"
              value={p.color}
              editor={editor}
              onChange={(v) => set({ color: v })}
            />
          </Row>
        </PanelSection>
      ) : null}
      <PanelSection title="Visibility">
        <Row
          label={
            editor.bp === 'desktop'
              ? 'Show'
              : `Show at ${editor.bp === 'tablet' ? 'Tablet' : 'Phone'}`
          }
          k="hidden"
          editor={editor}
        >
          <Segments
            label="Show"
            value={p.hidden === true}
            options={[
              { value: false, label: 'Shown' },
              { value: true, label: 'Hidden' },
            ]}
            onChange={(v) => set({ hidden: editor.bp === 'desktop' ? v || undefined : v })}
          />
        </Row>
      </PanelSection>
    </>
  );
}
