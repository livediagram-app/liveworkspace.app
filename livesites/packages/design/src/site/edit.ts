// Editing a site (docs/specs/030-site/site-model.md): every change the editor, an agent or a test makes to pages,
// sections and nodes, as pure functions from one site to the next. Each returns the site unchanged (the same object)
// when it changes nothing, so a commit that does nothing is no undo step.
import { resetOverride, setPropsAt } from './breakpoints';
import type { SiteConcept } from './concept-graphic';
import { siteNodeId } from './parse';
import { checkRoute, HOME_ROUTE, homePageOf, makeHomePage, suggestRoute } from './routes';
import {
  SITE_FOOTER,
  SITE_HEADER,
  SITE_LIMITS,
  type Breakpoint,
  type NodeProps,
  type OverrideBreakpoint,
  type Site,
  type SiteNode,
  type SitePage,
  type SiteSection,
  type SiteTheme,
  type TextStyleId,
} from './types';

// --- Trees ---------------------------------------------------------------------------------------------------------

export function findNode(root: SiteNode, id: string): SiteNode | undefined {
  if (root.id === id) return root;
  for (const c of root.children ?? []) {
    const hit = findNode(c, id);
    if (hit) return hit;
  }
  return undefined;
}

/** The path of ids from the root to `id` (inclusive), or [] when it is not in the tree. */
export function nodePath(root: SiteNode, id: string): SiteNode[] {
  if (root.id === id) return [root];
  for (const c of root.children ?? []) {
    const p = nodePath(c, id);
    if (p.length) return [root, ...p];
  }
  return [];
}

/** The tree with `id`'s node replaced by `fn(node)` (null removes it). The same tree when nothing changed. */
export function mapNode(
  root: SiteNode,
  id: string,
  fn: (n: SiteNode) => SiteNode | null,
): SiteNode | null {
  if (root.id === id) return fn(root);
  if (!root.children) return root;
  let changed = false;
  const children: SiteNode[] = [];
  for (const c of root.children) {
    const next = mapNode(c, id, fn);
    if (next !== c) changed = true;
    if (next) children.push(next);
  }
  return changed ? { ...root, children } : root;
}

/** A deep copy of a tree with every node given a fresh id. */
export function cloneTree(node: SiteNode): SiteNode {
  return {
    ...structuredClone({ ...node, children: undefined }),
    id: siteNodeId(),
    ...(node.children ? { children: node.children.map(cloneTree) } : {}),
  };
}

export function countNodes(node: SiteNode): number {
  return 1 + (node.children ?? []).reduce((s, c) => s + countNodes(c), 0);
}

/** Every node of a tree, depth first. */
export function* walkNodes(node: SiteNode): Generator<SiteNode> {
  yield node;
  for (const c of node.children ?? []) yield* walkNodes(c);
}

// --- Sections ------------------------------------------------------------------------------------------------------

export const isChromeSlot = (pageId: string) => pageId === SITE_HEADER || pageId === SITE_FOOTER;

/** A page's own sections, in order (not the header or footer). */
export function sectionsOf(site: Pick<Site, 'sections'>, pageId: string): SiteSection[] {
  return site.sections.filter((s) => s.pageId === pageId);
}

/** The section with `index` among `pageId`'s, inserted at that place in the site's list. */
export function insertSection(
  site: Site,
  pageId: string,
  section: Omit<SiteSection, 'pageId'>,
  index?: number,
): Site {
  if (site.sections.length >= SITE_LIMITS.sections) return site;
  const placed: SiteSection = { ...section, pageId };
  if (isChromeSlot(pageId)) {
    // One header and one footer: a new one replaces the old.
    return { ...site, sections: [...site.sections.filter((s) => s.pageId !== pageId), placed] };
  }
  const own = sectionsOf(site, pageId);
  const at = index === undefined ? own.length : Math.max(0, Math.min(own.length, index));
  const sections = [...site.sections];
  if (at < own.length) sections.splice(sections.indexOf(own[at]!), 0, placed);
  else if (own.length) sections.splice(sections.indexOf(own[own.length - 1]!) + 1, 0, placed);
  else sections.push(placed);
  return { ...site, sections };
}

/** The section moved `delta` places among its page's (Move Up is -1). */
export function moveSection(site: Site, sectionId: string, delta: number): Site {
  const s = site.sections.find((x) => x.id === sectionId);
  if (!s || isChromeSlot(s.pageId)) return site;
  const own = sectionsOf(site, s.pageId);
  const from = own.indexOf(s);
  const to = Math.max(0, Math.min(own.length - 1, from + delta));
  if (to === from) return site;
  const reordered = [...own];
  reordered.splice(from, 1);
  reordered.splice(to, 0, s);
  // The page's sections take their new order in the slots they held in the site's list.
  const slots = own.map((x) => site.sections.indexOf(x));
  const sections = [...site.sections];
  slots.forEach((slot, i) => {
    sections[slot] = reordered[i]!;
  });
  return { ...site, sections };
}

/** The section placed at `index` among `pageId`'s (a drag between pages, or within one). */
export function placeSection(site: Site, sectionId: string, pageId: string, index: number): Site {
  const s = site.sections.find((x) => x.id === sectionId);
  if (!s || isChromeSlot(s.pageId) || isChromeSlot(pageId)) return site;
  const without = { ...site, sections: site.sections.filter((x) => x.id !== sectionId) };
  const { pageId: _old, ...rest } = s;
  return insertSection(without, pageId, rest, index);
}

/** `id` names the copy, so a caller that selects it can choose it before the commit runs. */
export function duplicateSection(
  site: Site,
  sectionId: string,
  id: string = siteNodeId('s'),
): { site: Site; id: string | null } {
  const s = site.sections.find((x) => x.id === sectionId);
  if (!s || isChromeSlot(s.pageId) || site.sections.length >= SITE_LIMITS.sections)
    return { site, id: null };
  const copy: SiteSection = { ...s, id, root: cloneTree(s.root) };
  const sections = [...site.sections];
  sections.splice(sections.indexOf(s) + 1, 0, copy);
  return { site: { ...site, sections }, id: copy.id };
}

export function deleteSection(site: Site, sectionId: string): Site {
  if (!site.sections.some((s) => s.id === sectionId)) return site;
  return { ...site, sections: site.sections.filter((s) => s.id !== sectionId) };
}

export function replaceSection(site: Site, sectionId: string, next: SiteSection): Site {
  const i = site.sections.findIndex((s) => s.id === sectionId);
  if (i < 0 || site.sections[i] === next) return site;
  const sections = [...site.sections];
  sections[i] = next;
  return { ...site, sections };
}

// --- Nodes ---------------------------------------------------------------------------------------------------------

/** The tree a section's edits land on: its component's when it shows one (so every use changes), else its own. */
function editRoot(site: Site, section: SiteSection): { root: SiteNode; component?: string } {
  if (section.componentId) {
    const c = site.components?.find((x) => x.id === section.componentId);
    if (c) return { root: c.root, component: c.id };
  }
  return { root: section.root };
}

/** The section's tree with `fn` applied, written back where it lives (the section, or its component). */
export function updateSectionTree(
  site: Site,
  sectionId: string,
  fn: (root: SiteNode) => SiteNode,
): Site {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section) return site;
  const { root, component } = editRoot(site, section);
  const next = fn(root);
  if (next === root) return site;
  if (component) {
    return {
      ...site,
      components: site.components!.map((c) => (c.id === component ? { ...c, root: next } : c)),
    };
  }
  return replaceSection(site, sectionId, { ...section, root: next });
}

export function updateNode(
  site: Site,
  sectionId: string,
  nodeId: string,
  fn: (n: SiteNode) => SiteNode | null,
): Site {
  return updateSectionTree(site, sectionId, (root) => {
    // The section's own root is never removed through its node.
    if (root.id === nodeId) {
      const next = fn(root);
      return next ?? root;
    }
    return mapNode(root, nodeId, fn) ?? root;
  });
}

/** `patch` written to a node at a breakpoint (base at Desktop, an override below). */
export function setNodeProps(
  site: Site,
  sectionId: string,
  nodeId: string,
  bp: Breakpoint,
  patch: NodeProps,
): Site {
  return updateNode(site, sectionId, nodeId, (n) => setPropsAt(n, bp, patch));
}

export function resetNodeProp(
  site: Site,
  sectionId: string,
  nodeId: string,
  bp: OverrideBreakpoint,
  key: keyof NodeProps,
): Site {
  return updateNode(site, sectionId, nodeId, (n) => resetOverride(n, bp, key));
}

/** A copy of a node placed after it in its stack. */
export function duplicateNode(site: Site, sectionId: string, nodeId: string): Site {
  return updateSectionTree(site, sectionId, (root) => {
    const path = nodePath(root, nodeId);
    const parent = path[path.length - 2];
    if (!parent || countNodes(root) + countNodes(path[path.length - 1]!) > SITE_LIMITS.nodes)
      return root;
    return (
      mapNode(root, parent.id, (p) => {
        const children = [...(p.children ?? [])];
        const i = children.findIndex((c) => c.id === nodeId);
        children.splice(i + 1, 0, cloneTree(children[i]!));
        return { ...p, children };
      }) ?? root
    );
  });
}

/** A node moved `delta` places among its siblings. */
export function moveNode(site: Site, sectionId: string, nodeId: string, delta: number): Site {
  return updateSectionTree(site, sectionId, (root) => {
    const path = nodePath(root, nodeId);
    const parent = path[path.length - 2];
    if (!parent) return root;
    return (
      mapNode(root, parent.id, (p) => {
        const children = [...(p.children ?? [])];
        const i = children.findIndex((c) => c.id === nodeId);
        const to = Math.max(0, Math.min(children.length - 1, i + delta));
        if (to === i) return p;
        const [n] = children.splice(i, 1);
        children.splice(to, 0, n!);
        return { ...p, children };
      }) ?? root
    );
  });
}

export function deleteNode(site: Site, sectionId: string, nodeId: string): Site {
  return updateSectionTree(site, sectionId, (root) =>
    root.id === nodeId ? root : (mapNode(root, nodeId, () => null) ?? root),
  );
}

/** A node added as the last child of `parentId` (or after `afterId` in it). */
export function insertNode(
  site: Site,
  sectionId: string,
  parentId: string,
  node: SiteNode,
  afterId?: string,
): Site {
  return updateSectionTree(site, sectionId, (root) => {
    if (countNodes(root) + countNodes(node) > SITE_LIMITS.nodes) return root;
    return (
      mapNode(root, parentId, (p) => {
        const children = [...(p.children ?? [])];
        const i = afterId ? children.findIndex((c) => c.id === afterId) : -1;
        children.splice(i < 0 ? children.length : i + 1, 0, node);
        return { ...p, children };
      }) ?? root
    );
  });
}

// --- Components ----------------------------------------------------------------------------------------------------

/** The section saved as a component, and the section made its first use. */
export function saveAsComponent(
  site: Site,
  sectionId: string,
  name: string,
): { site: Site; componentId: string | null } {
  const s = site.sections.find((x) => x.id === sectionId);
  if (!s || s.componentId || (site.components?.length ?? 0) >= SITE_LIMITS.components)
    return { site, componentId: null };
  const id = siteNodeId('c');
  // A Concept Graphic's graphic and rows go with its tree (section-library.md "Concept graphics").
  const component = {
    id,
    name: name.slice(0, SITE_LIMITS.nameLength) || 'Component',
    kind: s.kind,
    root: s.root,
    ...(s.variant ? { variant: s.variant } : {}),
    ...(s.concept ? { concept: structuredClone(s.concept) } : {}),
  };
  const next = replaceSection(
    { ...site, components: [...(site.components ?? []), component] },
    sectionId,
    { ...s, componentId: id },
  );
  return { site: next, componentId: id };
}

/** A component placed on a page as a new section. */
export function placeComponent(
  site: Site,
  componentId: string,
  pageId: string,
  index?: number,
  id: string = siteNodeId('s'),
): Site {
  const c = site.components?.find((x) => x.id === componentId);
  if (!c) return site;
  return insertSection(
    site,
    pageId,
    {
      id,
      kind: c.kind,
      ...(c.variant ? { variant: c.variant } : {}),
      root: cloneTree(c.root),
      componentId,
    },
    index,
  );
}

/** The section stops showing its component: it keeps a copy of the component's tree as its own. */
export function detachComponent(site: Site, sectionId: string): Site {
  const s = site.sections.find((x) => x.id === sectionId);
  const c = s?.componentId && site.components?.find((x) => x.id === s.componentId);
  if (!s || !c) return site;
  const { componentId: _gone, ...rest } = s;
  return replaceSection(site, sectionId, {
    ...rest,
    root: cloneTree(c.root),
    ...(c.concept ? { concept: structuredClone(c.concept) } : {}),
  });
}

/** A Concept Graphic's rows set where they live: its component's for a component's use (so every page that shows it
 *  changes, section-library.md "Concept graphics"), else the section's own. */
export function setSectionConcept(site: Site, sectionId: string, concept: SiteConcept): Site {
  const s = site.sections.find((x) => x.id === sectionId);
  if (!s || s.kind !== 'concept') return site;
  const c = s.componentId ? site.components?.find((x) => x.id === s.componentId) : undefined;
  if (c)
    return {
      ...site,
      components: site.components!.map((x) => (x === c ? { ...c, concept } : x)),
    };
  return replaceSection(site, sectionId, { ...s, concept });
}

/** How many sections show each component. */
export function componentUses(site: Site, componentId: string): number {
  return site.sections.filter((s) => s.componentId === componentId).length;
}

// --- Pages ---------------------------------------------------------------------------------------------------------

export function addPage(
  site: Site,
  title: string,
  sections: Omit<SiteSection, 'pageId'>[] = [],
  id: string = siteNodeId('p'),
): { site: Site; pageId: string | null } {
  if (site.pages.length >= SITE_LIMITS.pages) return { site, pageId: null };
  const clean = title.trim().slice(0, SITE_LIMITS.titleLength) || 'New Page';
  const page: SitePage = { id, title: clean, route: suggestRoute(clean, site.pages) };
  let next: Site = { ...site, pages: [...site.pages, page] };
  for (const s of sections) next = insertSection(next, id, s);
  return { site: next, pageId: id };
}

export function updatePage(site: Site, pageId: string, patch: Partial<Omit<SitePage, 'id'>>): Site {
  const i = site.pages.findIndex((p) => p.id === pageId);
  if (i < 0) return site;
  const page: SitePage = { ...site.pages[i]!, ...patch };
  if (patch.nav === undefined && 'nav' in patch) delete page.nav;
  if (patch.seo && !Object.keys(patch.seo).length) delete page.seo;
  if (JSON.stringify(page) === JSON.stringify(site.pages[i])) return site;
  const pages = [...site.pages];
  pages[i] = page;
  return { ...site, pages };
}

/** The route set when it is valid; the site unchanged otherwise. The home page keeps `/` (makeHome moves it). */
export function setRoute(site: Site, pageId: string, route: string): Site {
  const page = site.pages.find((p) => p.id === pageId);
  if (!page || page.route === HOME_ROUTE || route === HOME_ROUTE) return site;
  if (checkRoute(route, site.pages, pageId)) return site;
  return updatePage(site, pageId, { route });
}

export function makeHome(site: Site, pageId: string): Site {
  const pages = makeHomePage(site.pages, pageId);
  return pages === site.pages ? site : { ...site, pages };
}

/** A page moved to `index` in the Pages panel (and the navigation). */
export function movePage(site: Site, pageId: string, index: number): Site {
  const from = site.pages.findIndex((p) => p.id === pageId);
  const to = Math.max(0, Math.min(site.pages.length - 1, index));
  if (from < 0 || from === to) return site;
  const pages = [...site.pages];
  const [p] = pages.splice(from, 1);
  pages.splice(to, 0, p!);
  return { ...site, pages };
}

/** A page deleted with its sections. The last page is never deleted; a deleted home page hands `/` to the first. */
export function deletePage(site: Site, pageId: string): Site {
  if (site.pages.length <= 1 || !site.pages.some((p) => p.id === pageId)) return site;
  let pages = site.pages.filter((p) => p.id !== pageId);
  if (!pages.some((p) => p.route === HOME_ROUTE)) pages = makeHomePage(pages, pages[0]!.id);
  // Links to the page go nowhere now: they are kept (a person may restore the page) and drawn without an address.
  return { ...site, pages, sections: site.sections.filter((s) => s.pageId !== pageId) };
}

/** A copy of a page and its sections, "<title> Copy", after it; `copyId` names the copy (so its caller can show it). */
export function duplicatePage(
  site: Site,
  pageId: string,
  copyId: string = siteNodeId('p'),
): { site: Site; pageId: string | null } {
  const page = site.pages.find((p) => p.id === pageId);
  if (!page) return { site, pageId: null };
  const copies = sectionsOf(site, pageId).map((s) => ({
    id: siteNodeId('s'),
    kind: s.kind,
    ...(s.variant ? { variant: s.variant } : {}),
    ...(s.componentId ? { componentId: s.componentId } : {}),
    ...(s.concept ? { concept: structuredClone(s.concept) } : {}),
    root: cloneTree(s.root),
  }));
  const added = addPage(site, `${page.title} Copy`, copies, copyId);
  if (!added.pageId) return added;
  // The copy sits after its page.
  const idx = site.pages.indexOf(page) + 1;
  return { site: movePage(added.site, added.pageId, idx), pageId: added.pageId };
}

export { homePageOf };

// --- Theme ---------------------------------------------------------------------------------------------------------

export function setTheme(site: Site, theme: SiteTheme): Site {
  return JSON.stringify(site.theme) === JSON.stringify(theme) ? site : { ...site, theme };
}

/** How many nodes across the site use a text style ("used in 6 places"). */
export function textStyleUses(site: Site, style: TextStyleId): number {
  let n = 0;
  const roots = [
    ...site.sections.filter((s) => !s.componentId).map((s) => s.root),
    ...(site.components ?? []).map((c) => c.root),
  ];
  for (const r of roots)
    for (const node of walkNodes(r)) {
      if (node.type !== 'text') continue;
      const styles = [
        node.props.textStyle ?? 'body',
        node.overrides?.tablet?.textStyle,
        node.overrides?.phone?.textStyle,
      ];
      if (styles.includes(style)) n++;
    }
  return n;
}
