'use client';
// A form field's Field group (site-editor.md "Right panel", Field): its Label, its Kind (Text, Email or Long Text) and
// its Example (the placeholder), the words shown in the box until a visitor types. The words are the page's at every size, so
// they go to Desktop's base, as a text's do.
import type { NodeProps } from '@livesites/design/site';
import type { PropEditor } from '../SiteDesignPanel';
import { PanelSection } from '../site-ui';
import { Field, PictureChoice } from './fields';
import { LiveText } from './LiveText';

type Kind = NonNullable<NodeProps['fieldKind']>;

const KINDS: { value: Kind; label: string; picture: null; caption: true }[] = [
  { value: 'text', label: 'Text', picture: null, caption: true },
  { value: 'email', label: 'Email', picture: null, caption: true },
  { value: 'textarea', label: 'Long Text', picture: null, caption: true },
];

export function FieldControls({ editor }: { editor: PropEditor }) {
  const { node } = editor;
  const kind: Kind = node.props.fieldKind === 'select' ? 'text' : (node.props.fieldKind ?? 'text');
  return (
    <PanelSection title="Field">
      <Field label="Label" k="text" editor={editor} labelFor={`field-label-${node.id}`} inside>
        <LiveText
          key={`label-${node.id}`}
          id={`field-label-${node.id}`}
          label="Label"
          field="text"
          base
          value={node.props.text ?? ''}
          editor={editor}
          inside
        />
      </Field>
      <Field label="Kind" k="fieldKind" editor={editor} inside>
        <PictureChoice
          label="Kind"
          inside="Kind"
          value={kind}
          options={KINDS}
          onChange={(v) => editor.set({ fieldKind: v })}
        />
      </Field>
      <Field
        label="Example"
        k="placeholder"
        editor={editor}
        labelFor={`field-placeholder-${node.id}`}
        inside
      >
        <LiveText
          key={`placeholder-${node.id}`}
          id={`field-placeholder-${node.id}`}
          label="Example"
          field="placeholder"
          base
          value={node.props.placeholder ?? ''}
          editor={editor}
          inside
        />
      </Field>
    </PanelSection>
  );
}
