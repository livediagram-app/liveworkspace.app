'use client';
// The Design panel's settings for one node at one breakpoint (site-editor.md "Right panel"): only those that apply to
// its type, in plain-word groups: Content, Link, Image and Frame, Layout, Colour, Visibility (with Opacity). Every
// field has one shape (fields.tsx); a choice that is visual is picked by its picture. Colours are the site's palette
// roles, sizes its text styles and space steps, so a site stays on its theme.
import type { ReactNode } from 'react';
import {
  autoLink,
  textStyleUses,
  themeVariables,
  type NodeProps,
  type TextStyleId,
} from '@livesites/design/site';
import type { PropEditor } from '../SiteDesignPanel';
import { PanelSection } from '../site-ui';
import { BackgroundControls } from './BackgroundControls';
import { ColourField, Field, PictureChoice, SwitchField } from './fields';
import { AlignCentreGlyph, AlignEndGlyph, AlignStartGlyph } from './glyphs';
import { HeaderScrolling } from './HeaderScrolling';
import { IconChoice } from './IconChoice';
import { ImageControls } from './ImageControls';
import { MediaControls, MediaSwitch } from '../media/MediaControls';
import { LayoutControls } from './LayoutControls';
import { LinkField } from './LinkField';
import { LogoControls } from './LogoControls';
import { LiveText } from './LiveText';
import { OpacityField } from './OpacityField';
import type { InSection } from './PicturesControls';
import { TextStylePicker } from './TextStylePicker';

const ALIGN = [
  { value: 'start', label: 'Left', picture: <AlignStartGlyph /> },
  { value: 'center', label: 'Centre', picture: <AlignCentreGlyph /> },
  { value: 'end', label: 'Right', picture: <AlignEndGlyph /> },
] as const;

type Variant = NonNullable<NodeProps['variant']>;
const LOOKS: { value: Variant; label: string }[] = [
  { value: 'primary', label: 'Filled' },
  { value: 'secondary', label: 'Outline' },
  { value: 'ghost', label: 'Plain' },
];

/** A small button drawn as the site draws that look, in its own colours and corners. */
function LookSample({ editor, look }: { editor: PropEditor; look: Variant }) {
  const vars = themeVariables(editor.site.theme) as React.CSSProperties;
  const style: React.CSSProperties =
    look === 'primary'
      ? { background: 'var(--ls-accent)', color: 'var(--ls-accent-ink)' }
      : look === 'secondary'
        ? { boxShadow: 'inset 0 0 0 1.5px var(--ls-text)', color: 'var(--ls-text)' }
        : { color: 'var(--ls-text)', textDecoration: 'underline', textUnderlineOffset: 2 };
  return (
    <span
      aria-hidden
      className="flex h-7 w-full items-center justify-center rounded-md px-1.5"
      style={{ ...vars, background: 'var(--ls-background)' }}
    >
      <span
        className="flex h-[18px] w-12 items-center justify-center text-[9px] font-semibold"
        style={{ borderRadius: 'min(var(--ls-r-btn), 9px)', ...style }}
      >
        Aa
      </span>
    </span>
  );
}

export function NodeControls({
  editor,
  main,
  logo,
  header,
  base,
  dates,
  within,
}: {
  editor: PropEditor;
  main?: PropEditor | null;
  /** The header's brand at Desktop, for its Logo: given when a header or its brand is selected. */
  logo?: PropEditor | null;
  /** The whole header at Desktop, for its When Scrolling. */
  header?: PropEditor | null;
  /** The node at Desktop, for what is the same at every size (a background's picture and video). */
  base?: PropEditor | null;
  /** Under Opacity: a whole section's Show Between Dates. */
  dates?: ReactNode;
  /** A picture's section, where it has a choice for all its pictures. */
  within?: InSection | null;
}) {
  const { node, props: p, set, bp } = editor;
  const box = node.type === 'stack' || node.type === 'section';
  const words = node.type === 'text' || node.type === 'button' || node.type === 'link';
  const style: TextStyleId = p.textStyle ?? 'body';
  return (
    <>
      {words ? (
        <PanelSection title="Content">
          <Field label="Text" k="text" editor={editor} labelFor={`text-${node.id}`} inside>
            {/* Words are the page's at every size: they go to Desktop's base, never an override. */}
            <LiveText
              key={node.id}
              id={`text-${node.id}`}
              label="Text"
              field="text"
              base
              value={node.props.text ?? ''}
              multiline={node.type === 'text'}
              editor={editor}
              inside
            />
          </Field>
          {node.type === 'text' ? (
            <>
              <Field label="Style" k="textStyle" editor={editor} inside>
                <TextStylePicker
                  inside="Style"
                  theme={editor.site.theme}
                  value={style}
                  onChange={(v) => set({ textStyle: v })}
                />
                {node.props.textStyle ? (
                  <p className="mt-1.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    Used in {textStyleUses(editor.site, node.props.textStyle)} places. Style changes
                    them all.
                  </p>
                ) : null}
              </Field>
              <Field label="Align" k="textAlign" editor={editor} inside>
                <PictureChoice
                  label="Align"
                  inside="Align"
                  value={p.textAlign ?? 'start'}
                  options={ALIGN}
                  onChange={(v) => set({ textAlign: v })}
                />
              </Field>
            </>
          ) : null}
          {node.type === 'button' ? (
            <Field label="Look" k="variant" editor={editor} inside>
              <PictureChoice
                label="Look"
                inside="Look"
                tall
                value={p.variant ?? 'primary'}
                options={LOOKS.map((l) => ({
                  ...l,
                  caption: true,
                  picture: <LookSample editor={editor} look={l.value} />,
                }))}
                onChange={(v) => set({ variant: v })}
              />
            </Field>
          ) : null}
        </PanelSection>
      ) : null}
      {logo ? <LogoControls editor={logo} /> : null}
      {header ? <HeaderScrolling editor={header} /> : null}
      {node.type === 'button' || node.type === 'link' ? (
        <PanelSection title="Link">
          {/* Where it goes is the same at every size: Desktop's base, which is all the page draws. */}
          <Field label="Goes To" k="link" editor={base ?? editor} inside>
            <LinkField
              site={editor.site}
              value={(base ?? editor).props.link}
              onChange={(link) => (base ?? editor).set({ link })}
              onNewPage={(base ?? editor).linkToNewPage}
              auto={node.type === 'link' ? autoLink(p.text) : null}
            />
          </Field>
        </PanelSection>
      ) : null}
      {node.type === 'icon' ? (
        <PanelSection title="Icon">
          <IconChoice value={p.icon} onChange={(icon) => set({ icon })} />
        </PanelSection>
      ) : null}
      {/* A logo's picture is its Logo group's (LogoItemControls.tsx): no Frame or Alt Text of its own. */}
      {node.type === 'image' && !node.props.logo ? (
        <>
          <MediaSwitch base={base ?? editor} />
          <MediaControls editor={editor} base={base ?? editor} />
          <ImageControls
            editor={editor}
            media={node.props.media}
            base={base ?? editor}
            within={within}
          />
        </>
      ) : null}
      {box ? <LayoutControls editor={editor} main={main} /> : null}
      {node.type === 'text' || node.type === 'icon' || box ? (
        <PanelSection title="Colour">
          {/* A box's background is its own group, Background (BackgroundControls.tsx). */}
          <Field label="Text" k="color" editor={editor} inside>
            <ColourField
              inside="Text"
              label="Text Colour"
              value={p.color}
              editor={editor}
              onChange={(v) => set({ color: v })}
            />
          </Field>
        </PanelSection>
      ) : null}
      {box ? <BackgroundControls editor={editor} base={base ?? editor} /> : null}
      <PanelSection title="Visibility">
        <SwitchField
          label={`Show on ${bp === 'desktop' ? 'Desktop' : bp === 'tablet' ? 'Tablet' : 'Phone'}`}
          k="hidden"
          editor={editor}
          checked={p.hidden !== true}
          onChange={(show) => set({ hidden: bp === 'desktop' ? (show ? undefined : true) : !show })}
        />
        <OpacityField editor={editor} k="opacity" label="Opacity" />
        {dates}
      </PanelSection>
    </>
  );
}
