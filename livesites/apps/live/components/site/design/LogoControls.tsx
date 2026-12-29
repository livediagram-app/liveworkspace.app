'use client';
// A header's Logo in the Design panel (site-editor.md "Right panel", Logo): the picture left of the site name, on the
// header's brand link (section-library.md "A header's logo sits left of its name"). The panel hands it an editor for
// the brand at Desktop, since the logo is the same at every size.
import type { SiteNode, SiteSection } from '@livesites/design/site';
import { walkNodes } from '@livesites/design/site';
import { SLOTS } from '@livesites/templates/site';
import type { PropEditor } from '../SiteDesignPanel';
import { PanelSection } from '../site-ui';
import { Field } from './fields';
import { ImageField } from './ImageField';

/** The brand link a header carries: the one its logo sits on. Null for a section that is not a header. */
export function headerBrand(section: SiteSection, root: SiteNode): SiteNode | null {
  if (section.kind !== 'header') return null;
  for (const n of walkNodes(root)) if (n.type === 'link' && n.name === SLOTS.brand) return n;
  return null;
}

export function LogoControls({ editor }: { editor: PropEditor }) {
  return (
    <PanelSection title="Logo">
      <Field label="Picture" k="src" editor={editor} inside>
        <ImageField editor={editor} logo />
      </Field>
    </PanelSection>
  );
}
