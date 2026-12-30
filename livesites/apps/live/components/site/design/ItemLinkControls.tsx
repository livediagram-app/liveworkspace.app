'use client';
// A Work project's Link (site-editor.md "Right panel", Link; section-library.md "A project's link"): where the whole
// project goes, set from the project or any part of it with the field every button and link uses. The link is the same
// at every size, so `editor` is the project's node at Desktop.
import { isLinkableItem, nodePath, type SiteNode, type SiteSection } from '@livesites/design/site';
import type { PropEditor } from '../SiteDesignPanel';
import { PanelSection } from '../site-ui';
import { Field } from './fields';
import { LinkField } from './LinkField';

/** The project whose link a selection sets: the one it is, or is a part of. None for a button or link in one, which
 *  has a Link of its own. */
export function linkedItemOf(
  section: Pick<SiteSection, 'kind'>,
  root: SiteNode,
  node: SiteNode,
): SiteNode | null {
  if (node.type === 'button' || node.type === 'link') return null;
  return nodePath(root, node.id).findLast((n) => isLinkableItem(section.kind, n)) ?? null;
}

export function ItemLinkControls({ editor }: { editor: PropEditor }) {
  return (
    <PanelSection title="Link">
      <Field label="Goes To" k="link" editor={editor} inside>
        <LinkField
          site={editor.site}
          value={editor.props.link}
          onChange={(link) => editor.set({ link })}
          onNewPage={editor.linkToNewPage}
        />
      </Field>
    </PanelSection>
  );
}
