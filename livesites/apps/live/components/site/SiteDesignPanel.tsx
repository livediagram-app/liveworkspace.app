'use client';
// The Design panel (docs/specs/004-interface-design/site-editor.md "Design panel"): the selected section's or node's
// settings, on the canvas's right (a bottom sheet on a phone). It edits the breakpoint the device shown falls in
// (device-preview.md): no tabs of its own, only a quiet line at its top saying which and what an edit there does,
// Desktop the base, Tablet and Phone overrides that cascade down, with Reset to Desktop where there are some. A
// setting overridden at the shown breakpoint has a dot and its own Reset to Desktop.
import {
  addPage,
  overriddenKeys,
  resetNodeProp,
  resolveProps,
  setNodeProps,
  type Breakpoint,
  type NodeProps,
  type Site,
  type SiteNode,
  type SiteSection,
} from '@livesites/design/site';
import {
  contactFields,
  findNode,
  framedPictures,
  framedTree,
  isContactForm,
  replaceSection,
  sectionRoot,
  SITE_FOOTER,
  SITE_HEADER,
} from '@livesites/design/site';
import { kindLabel } from '@livesites/templates/site';
import { setSiteEditor, useSiteEditor } from './site-editor-store';
import { SitePanel } from './site-ui';
import { useSite } from './useSite';
import { useLiveSiteEdit } from './useLiveSiteEdit';
import { EditingLine } from './design/EditingLine';
import { NodeControls } from './design/NodeControls';
import { FieldControls } from './design/FieldControls';
import { ItemLinkControls, linkedItemOf } from './design/ItemLinkControls';
import { MotionControls } from './design/MotionControls';
import { SectionLooks } from './design/SectionLooks';
import { ContactSendTo } from './design/ContactSendTo';
import { ConceptControls } from './design/ConceptControls';
import { DetailsSit, FeatureParts } from './design/FeatureParts';
import { FooterBuiltWith } from './design/FooterBuiltWith';
import { AddEyebrow } from './design/AddEyebrow';
import { headerBrand } from './design/LogoControls';
import { LogoItemControls, logoItemOf } from './design/LogoItemControls';
import { LogosLook } from './design/LogosLook';
import { SectionDates } from '@/components/shortcuts/lazy';
import { useAutomationsAccess } from '@liveworkspace/automations-ui/AutomationsContext';
import { PicturesControls } from './design/PicturesControls';
import { ConnectedFrom } from './connected/ConnectedFrom';
import { SectionItemsGroups } from './items/ItemsGroup';
import { selectedItem, type SelectedItem } from './items/selected-item';
import { titleNoun } from './items/useItemActions';

const NODE_LABEL: Record<SiteNode['type'], string> = {
  section: 'Section',
  stack: 'Group',
  text: 'Text',
  button: 'Button',
  link: 'Link',
  image: 'Image',
  icon: 'Icon',
  divider: 'Rule',
  nav: 'Navigation',
  field: 'Form Field',
};

/** A picture showing something else is named for that. */
const mediaLabel = (n: SiteNode) =>
  n.type === 'image' && n.props.media ? (n.props.media === 'video' ? 'Video' : 'Embed') : null;

export type PropEditor = {
  node: SiteNode;
  props: NodeProps;
  bp: Breakpoint;
  overridden: Set<keyof NodeProps>;
  set: (patch: NodeProps) => void;
  reset: (key: keyof NodeProps) => void;
  site: Site;
  /** A new page named `title`, and the node's link pointed at it, in one undo step (Link's New Page). */
  linkToNewPage?: (title: string) => void;
  /** A typed field's edit, live on the canvas and one undo step (useLiveSiteEdit). `base` writes Desktop's value
   *  whatever breakpoint is shown (words are the page's at every size). */
  live: {
    set: (field: keyof NodeProps, patch: NodeProps, base?: boolean) => void;
    end: (field: keyof NodeProps, unchanged: boolean) => void;
    cancel: (field: keyof NodeProps) => void;
  };
};

export function SiteDesignPanel() {
  const { site, commit } = useSite();
  const live = useLiveSiteEdit();
  const selection = useSiteEditor((s) => s.selection);
  const bp = useSiteEditor((s) => s.breakpoint);
  // Only for someone who may keep this site's rules (docs/specs/013-workspace/automations.md "Shortcuts").
  const rules = useAutomationsAccess();
  if (!site || !selection) return null;
  const section = site.sections.find((s) => s.id === selection.sectionId);
  if (!section) return null;
  const root = sectionRoot(site, section);
  const node = selection.nodeId ? findNode(root, selection.nodeId) : root;
  if (!node) return null;
  // `at` edits another breakpoint than the one shown: a header's Logo is the brand's Desktop base, the same at every size.
  const editorFor = (target: SiteNode, at: Breakpoint = bp): PropEditor => ({
    node: target,
    props: resolveProps(target, at),
    bp: at,
    overridden: overriddenKeys(target, at),
    set: (patch) => commit((s) => setNodeProps(s, section.id, target.id, at, patch)),
    reset: (key) =>
      at === 'desktop'
        ? undefined
        : commit((s) => resetNodeProp(s, section.id, target.id, at, key)),
    site,
    linkToNewPage: (title) =>
      commit((s) => {
        const added = addPage(s, title);
        return added.pageId
          ? setNodeProps(added.site, section.id, target.id, at, {
              link: { kind: 'page', pageId: added.pageId },
            })
          : s;
      }),
    live: {
      set: (field, patch, base) =>
        live.change(`${target.id}:${field}:${base ? 'desktop' : at}`, (s) =>
          setNodeProps(s, section.id, target.id, base ? 'desktop' : at, patch),
        ),
      end: (field, unchanged) => {
        live.end(`${target.id}:${field}:desktop`, unchanged);
        live.end(`${target.id}:${field}:${at}`, unchanged);
      },
      cancel: (field) => {
        live.cancel(`${target.id}:${field}:desktop`);
        live.cancel(`${target.id}:${field}:${at}`);
      },
    },
  });
  const editor = editorFor(node);
  // A header, or its brand, offers its Logo (site-editor.md "Right panel", Logo).
  const brand = headerBrand(section, root);
  const logo = brand && (node === root || node === brand) ? editorFor(brand, 'desktop') : null;
  // A Logos item's logo, its picture or its words selected (site-editor.md "Right panel", Logo in a Logos section).
  const logoItem = node === root ? null : logoItemOf(root, node.id);
  // A whole section that draws logos offers its Colours and Logo Height.
  const logosLook = node === root && section.kind === 'logos';
  // A picture whose section has one choice for all of them.
  const within = framedPictures(section, root).includes(node)
    ? {
        look: root.props.pictures,
        drawn: findNode(framedTree(root, section.variant), node.id) ?? node,
      }
    : null;
  // The item the selection is, or is inside: its list shows with it marked (site-editor.md "Items in a section").
  const item = selectedItem(site, selection);
  // A Work project's link, from the project or any part of it (section-library.md "A project's link").
  const project = linkedItemOf(section, root, node);
  // A whole section on a phone offers On Phone for its main row or grid (its cards, people, plans), as o1-phone draws.
  const main = node === root ? mainRowOf(root) : null;
  const title =
    node === root
      ? `${kindLabel(section.kind)} Section`
      : `${selectionName(mediaLabel(node) ?? node.name ?? NODE_LABEL[node.type], item)} in ${kindLabel(section.kind)}`;
  return (
    <SitePanel
      name="Design"
      title={title}
      help="editingASelection"
      onClose={() => setSiteEditor({ selection: null, panel: null })}
      opensDialogs
    >
      <EditingLine
        bp={bp}
        own={[...editor.overridden].map(propWord)}
        onResetAll={() => resetAll(commit, section, node, bp)}
      />
      {node === root ? (
        <ConnectedFrom key={`${section.id}:${section.source?.itemId ?? ''}`} section={section} />
      ) : null}
      {node === root ? <SectionLooks site={site} section={section} /> : null}
      {/* An eyebrow is optional: a section, or its heading, without one offers it back (site-editor.md "Right panel"). */}
      {node === root || node.name === 'Heading' ? (
        <AddEyebrow site={site} sectionId={section.id} />
      ) : null}
      {/* A Concept Graphic's rows (section-library.md "Concept graphics"). */}
      {node === root && section.kind === 'concept' ? (
        <ConceptControls site={site} section={section} commit={commit} />
      ) : null}
      {node === root && isContactForm(site, section) ? (
        <ContactSendTo
          section={section}
          site={site}
          form={{
            siteName: site.settings.name,
            fields: contactFields(sectionRoot(site, section)).map(({ label, kind }) => ({
              label,
              kind,
            })),
          }}
          onChange={(sendTo) =>
            commit((s) => {
              const now = s.sections.find((x) => x.id === section.id);
              return now ? replaceSection(s, section.id, { ...now, sendTo }) : s;
            })
          }
        />
      ) : null}
      {/* A footer offers Show "Built with livesites", the Publish panel's own setting (section-library.md "Footer"). */}
      {node === root && (section.pageId === SITE_FOOTER || section.kind === 'footer') ? (
        <FooterBuiltWith />
      ) : null}
      {item?.group === 'items' ? (
        <FeatureParts
          site={site}
          section={section}
          itemId={item.id}
          whole={item.whole}
          editorFor={editorFor}
          commit={commit}
        />
      ) : null}
      {node === root || item?.group === 'items' ? (
        <DetailsSit site={site} section={section} commit={commit} />
      ) : null}
      {node === root || item || node.type === 'nav' ? (
        <SectionItemsGroups
          site={site}
          section={section}
          selectedId={item?.id ?? null}
          scope={item?.scope ?? null}
        />
      ) : null}
      {node === root ? (
        <PicturesControls section={section} editor={editorFor(root, 'desktop')} />
      ) : null}
      {logosLook ? <LogosLook editor={editorFor(root, 'desktop')} /> : null}
      {logoItem ? (
        <LogoItemControls
          picture={editorFor(logoItem.picture, 'desktop')}
          name={logoItem.name ? editorFor(logoItem.name, 'desktop') : null}
          showName={node.type !== 'text'}
        />
      ) : null}
      {project ? <ItemLinkControls editor={editorFor(project, 'desktop')} /> : null}
      {node.type === 'field' ? (
        <FieldControls editor={bp === 'desktop' ? editor : editorFor(node, 'desktop')} />
      ) : null}
      <NodeControls
        editor={editor}
        main={main ? editorFor(main) : null}
        logo={logo}
        header={node === root && section.pageId === SITE_HEADER ? editorFor(root, 'desktop') : null}
        base={bp === 'desktop' ? editor : editorFor(node, 'desktop')}
        dates={
          node === root && rules ? (
            <SectionDates key={section.id} site={site} section={section} commit={commit} />
          ) : null
        }
        within={within}
      />
      {/* Motion is the same at every size: it is set on the node's Desktop base (animation.md). */}
      <MotionControls editor={bp === 'desktop' ? editor : editorFor(node, 'desktop')} />
    </SitePanel>
  );
}

/** A part's name in the panel's title: the library's generic "Item" named for what the items are ("Item Text" in
 *  Testimonials is "Quote Text"), any other name as it is. */
export function partName(name: string, noun: string | undefined): string {
  if (!noun || !/^Item\b/.test(name)) return name;
  return `${titleNoun(noun)}${name.slice(4)}`;
}

/** What the panel's title calls a selected node: an item itself by what the items are ("Feature", "Paragraph"), a
 *  part of one by partName, anything else by its own name. */
export function selectionName(
  name: string,
  item: Pick<SelectedItem, 'whole' | 'noun'> | null,
): string {
  return item?.whole ? titleNoun(item.noun[0]) : partName(name, item?.noun[0]);
}

/** A section's main row or grid: its Items when it has them, else the first row or grid of two or more, searched
 *  breadth first so the outermost wins. Null when it has none (a hero of words alone). */
export function mainRowOf(root: SiteNode): SiteNode | null {
  const queue = [...(root.children ?? [])];
  let first: SiteNode | null = null;
  while (queue.length) {
    const n = queue.shift()!;
    const many =
      n.type === 'stack' && n.props.direction !== 'column' && (n.children?.length ?? 0) >= 2;
    if (many && n.name === 'Items') return n;
    if (many && !n.props.hidden) first ??= n;
    queue.push(...(n.children ?? []));
  }
  return first;
}

const WORDS: Partial<Record<keyof NodeProps, string>> = {
  textStyle: 'size',
  textAlign: 'alignment',
  phoneLayout: 'phone layout',
  hidden: 'visibility',
  anim: 'animation',
  fit: 'picture size',
  imageWidth: 'width',
  mediaHeight: 'height',
  aspect: 'shape',
  reverse: 'order',
  equalHeight: 'heights',
  sticky: 'when scrolling',
  focus: 'part kept in view',
  bgMedia: 'background',
  bgFit: 'background fit',
  bgFocus: 'background position',
  bgOverlay: 'overlay',
  bgOverlayOpacity: 'overlay strength',
  bgOpacity: 'picture opacity',
};
export function propWord(key: keyof NodeProps): string {
  return WORDS[key] ?? String(key).replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`);
}

function resetAll(
  commit: (fn: (s: Site) => Site) => void,
  section: SiteSection,
  node: SiteNode,
  bp: Breakpoint,
): void {
  if (bp === 'desktop') return;
  const keys = [...overriddenKeys(node, bp)];
  commit((s) => keys.reduce((acc, k) => resetNodeProp(acc, section.id, node.id, bp, k), s));
}
