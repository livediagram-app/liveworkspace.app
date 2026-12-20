'use client';
// The Design panel (docs/specs/004-interface-design/site-editor.md "Design panel"): the selected section's or node's
// settings, on the canvas's right (a bottom sheet on a phone). The breakpoint switch at its top says where an edit
// goes: Desktop sets the base, Tablet and Phone write overrides that cascade down. A setting overridden at the shown
// breakpoint has a dot and its own Reset to Desktop; the switch dots a breakpoint holding any override.
import {
  OVERRIDE_BREAKPOINTS,
  overriddenKeys,
  resetNodeProp,
  resolveProps,
  setNodeProps,
  textStyleUses,
  type Breakpoint,
  type NodeProps,
  type OverrideBreakpoint,
  type Site,
  type SiteNode,
  type SiteSection,
} from '@livesite/design/site';
import { findNode, sectionRoot } from '@livesite/design/site';
import { kindLabel } from '@livesite/templates/site';
import { setSiteEditor, useSiteEditor } from './site-editor-store';
import { PanelSection, SitePanel } from './site-ui';
import { useSite } from './useSite';
import { useLiveSiteEdit } from './useLiveSiteEdit';
import { BreakpointSwitch } from './design/BreakpointSwitch';
import { NodeControls } from './design/NodeControls';
import { SectionLooks } from './design/SectionLooks';
import { ConnectedFrom } from './connected/ConnectedFrom';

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

export type PropEditor = {
  node: SiteNode;
  props: NodeProps;
  bp: Breakpoint;
  overridden: Set<keyof NodeProps>;
  set: (patch: NodeProps) => void;
  reset: (key: keyof NodeProps) => void;
  site: Site;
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
  if (!site || !selection) return null;
  const section = site.sections.find((s) => s.id === selection.sectionId);
  if (!section) return null;
  const root = sectionRoot(site, section);
  const node = selection.nodeId ? findNode(root, selection.nodeId) : root;
  if (!node) return null;
  const editorFor = (target: SiteNode): PropEditor => ({
    node: target,
    props: resolveProps(target, bp),
    bp,
    overridden: overriddenKeys(target, bp),
    set: (patch) => commit((s) => setNodeProps(s, section.id, target.id, bp, patch)),
    reset: (key) =>
      bp === 'desktop'
        ? undefined
        : commit((s) => resetNodeProp(s, section.id, target.id, bp, key)),
    site,
    live: {
      set: (field, patch, base) =>
        live.change(`${target.id}:${field}:${base ? 'desktop' : bp}`, (s) =>
          setNodeProps(s, section.id, target.id, base ? 'desktop' : bp, patch),
        ),
      end: (field, unchanged) => {
        live.end(`${target.id}:${field}:desktop`, unchanged);
        live.end(`${target.id}:${field}:${bp}`, unchanged);
      },
      cancel: (field) => {
        live.cancel(`${target.id}:${field}:desktop`);
        live.cancel(`${target.id}:${field}:${bp}`);
      },
    },
  });
  const editor = editorFor(node);
  // A whole section on a phone offers On Phone for its main row or grid (its cards, people, plans), as o1-phone draws.
  const main = node === root ? mainRowOf(root) : null;
  const dots = Object.fromEntries(
    OVERRIDE_BREAKPOINTS.map((b) => [b, overriddenKeys(node, b).size > 0]),
  ) as Record<OverrideBreakpoint, boolean>;
  const title =
    node === root
      ? `${kindLabel(section.kind)} Section`
      : `${node.name ?? NODE_LABEL[node.type]} in ${kindLabel(section.kind)}`;
  return (
    <SitePanel
      name="Design"
      title={title}
      side="right"
      width={300}
      onClose={() => setSiteEditor({ selection: null, panel: null })}
    >
      <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <BreakpointSwitch
          value={bp}
          dots={dots}
          onChange={(b) => setSiteEditor({ breakpoint: b })}
        />
        <BreakpointNote editor={editor} onResetAll={() => resetAll(commit, section, node, bp)} />
      </div>
      {node === root ? (
        <ConnectedFrom key={`${section.id}:${section.source?.itemId ?? ''}`} section={section} />
      ) : null}
      {node === root ? <SectionLooks section={section} /> : null}
      {node.type === 'text' && node.props.textStyle ? (
        <PanelSection title="Text Style">
          <p className="-mt-1 mb-2 text-xs text-slate-500 dark:text-slate-400">
            Used in {textStyleUses(site, node.props.textStyle)} places. Theme Studio changes them
            all.
          </p>
        </PanelSection>
      ) : null}
      <NodeControls editor={editor} main={main ? editorFor(main) : null} />
    </SitePanel>
  );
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

function BreakpointNote({ editor, onResetAll }: { editor: PropEditor; onResetAll: () => void }) {
  const { bp, overridden } = editor;
  if (bp === 'desktop')
    return (
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        Changes here are the base. Tablet and Phone follow them unless they have their own.
      </p>
    );
  const name = bp === 'tablet' ? 'Tablet' : 'Phone';
  if (!overridden.size)
    return (
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        {name} follows Desktop. A change here is for {name} and smaller only.
      </p>
    );
  return (
    <div className="mt-2 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-600" aria-hidden />
      <span className="flex-1">
        {name} has its own {[...overridden].map(propWord).join(', ')}. Everything else follows
        Desktop.
      </span>
      <button
        type="button"
        onClick={onResetAll}
        className="shrink-0 cursor-pointer font-semibold text-cyan-700 hover:underline dark:text-cyan-300"
      >
        Reset to Desktop
      </button>
    </div>
  );
}

const WORDS: Partial<Record<keyof NodeProps, string>> = {
  textStyle: 'size',
  textAlign: 'alignment',
  phoneLayout: 'phone layout',
  hidden: 'visibility',
  fit: 'picture size',
  imageWidth: 'width',
  aspect: 'shape',
  reverse: 'order',
  equalHeight: 'heights',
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
