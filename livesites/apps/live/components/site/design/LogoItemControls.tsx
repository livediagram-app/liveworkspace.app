'use client';
// A Logos item's logo in the Design panel (site-editor.md "Right panel", Logo in a Logos section; section-library.md
// "A logo may be a picture"): its picture (the person's own, a built-in mark, or none, when its name shows as words)
// and its Name, the words shown without a picture and the picture's alt text. Both are the same at every size, so the
// panel hands it editors at Desktop.
import { isLogo, type SiteNode } from '@livesites/design/site';
import type { PropEditor } from '../SiteDesignPanel';
import { PanelSection } from '../site-ui';
import { Field } from './fields';
import { ImageField } from './ImageField';
import { LiveText } from './LiveText';

/** The logo item a node is part of: its logo picture and its name's words. Null when the node is in none. */
export function logoItemOf(
  root: SiteNode,
  nodeId: string,
): { picture: SiteNode; name: SiteNode | null } | null {
  const walk = (n: SiteNode): { picture: SiteNode; name: SiteNode | null } | null => {
    const kids = n.children ?? [];
    const picture = kids.find(isLogo);
    if (picture && (n.id === nodeId || kids.some((c) => c.id === nodeId)))
      return { picture, name: kids.find((c) => c.type === 'text') ?? null };
    for (const c of kids) {
      const hit = walk(c);
      if (hit) return hit;
    }
    return null;
  };
  return walk(root);
}

export function LogoItemControls({
  picture,
  name,
  showName,
}: {
  picture: PropEditor;
  /** The name's words. */
  name: PropEditor | null;
  /** Whether Name shows here: not while the words themselves are selected, whose Content already holds them. */
  showName: boolean;
}) {
  const words = name?.node.props.text ?? '';
  return (
    <PanelSection title="Logo">
      <Field label="Picture" k={['src', 'mark']} editor={picture} inside>
        <ImageField editor={picture} marks={{ name: words || picture.node.props.alt || '' }} />
      </Field>
      {name && showName ? (
        <Field label="Name" k="text" editor={name} labelFor={`logo-name-${name.node.id}`} inside>
          <LiveText
            inside
            key={name.node.id}
            id={`logo-name-${name.node.id}`}
            label="Name"
            field="text"
            base
            value={words}
            placeholder="The company’s name"
            editor={name}
          />
        </Field>
      ) : null}
    </PanelSection>
  );
}
