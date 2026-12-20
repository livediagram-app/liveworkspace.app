// Breakpoint overrides (docs/specs/030-site/site-model.md "Breakpoints and overrides"): a node's props at a breakpoint
// are its Desktop props, then Tablet's overrides, then (at Phone) Phone's. Writing at a breakpoint sets the base at
// Desktop and an override below it, dropping any override the cascade already gives.
import type { Breakpoint, NodeProps, NodeOverrides, OverrideBreakpoint, SiteNode } from './types';

/** The breakpoints a value cascades through to reach `bp`, largest first. */
function cascadeOf(bp: Breakpoint): readonly OverrideBreakpoint[] {
  return bp === 'desktop' ? [] : bp === 'tablet' ? ['tablet'] : ['tablet', 'phone'];
}

/** The node's props as `bp` reads them. Returns `node.props` itself at Desktop or when nothing overrides. */
export function resolveProps(
  node: Pick<SiteNode, 'props' | 'overrides'>,
  bp: Breakpoint,
): NodeProps {
  const steps = cascadeOf(bp);
  let out = node.props;
  for (const step of steps) {
    const o = node.overrides?.[step];
    if (o && Object.keys(o).length) out = { ...out, ...o };
  }
  return out;
}

/** The props the cascade gives `bp` before its own overrides: Desktop's for Tablet, Tablet's resolved for Phone. */
export function inheritedProps(
  node: Pick<SiteNode, 'props' | 'overrides'>,
  bp: OverrideBreakpoint,
): NodeProps {
  return bp === 'tablet' ? node.props : resolveProps(node, 'tablet');
}

/** The props overridden at `bp` (its own overrides' keys), for the Design panel's dots. */
export function overriddenKeys(
  node: Pick<SiteNode, 'overrides'>,
  bp: Breakpoint,
): Set<keyof NodeProps> {
  if (bp === 'desktop') return new Set();
  return new Set(Object.keys(node.overrides?.[bp] ?? {}) as (keyof NodeProps)[]);
}

/** Whether `node` has any override anywhere. */
export function hasOverrides(node: Pick<SiteNode, 'overrides'>): boolean {
  return (
    !!node.overrides && Object.values(node.overrides).some((o) => o && Object.keys(o).length > 0)
  );
}

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

function tidyOverrides(o: NodeOverrides): NodeOverrides | undefined {
  const out: NodeOverrides = {};
  for (const bp of ['tablet', 'phone'] as const) {
    const v = o[bp];
    if (v && Object.keys(v).length) out[bp] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

function withOverrides<N extends Pick<SiteNode, 'props' | 'overrides'>>(
  node: N,
  o: NodeOverrides,
): N {
  const tidy = tidyOverrides(o);
  const next = { ...node };
  if (tidy) next.overrides = tidy;
  else delete next.overrides;
  return next;
}

/**
 * The node with `patch` written at `bp`. At Desktop it sets the base (a value `undefined` clears it). At Tablet or
 * Phone it sets an override, unless the cascade already gives that value, in which case any override of the key at
 * `bp` is removed. Phone's overrides that would now restate what Tablet gives are dropped too.
 */
export function setPropsAt<N extends Pick<SiteNode, 'props' | 'overrides'>>(
  node: N,
  bp: Breakpoint,
  patch: NodeProps,
): N {
  if (bp === 'desktop') {
    const props = { ...node.props } as Record<string, unknown>;
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) delete props[k];
      else props[k] = v;
    }
    return dropRedundant({ ...node, props: props as NodeProps });
  }
  const inherited = inheritedProps(node, bp) as Record<string, unknown>;
  const own = { ...(node.overrides?.[bp] ?? {}) } as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined || same(inherited[k], v)) delete own[k];
    else own[k] = v;
  }
  return dropRedundant(withOverrides(node, { ...node.overrides, [bp]: own as NodeProps }));
}

/** The node with `key`'s override at `bp` removed (Reset to Desktop): it reads the cascade again. */
export function resetOverride<N extends Pick<SiteNode, 'props' | 'overrides'>>(
  node: N,
  bp: OverrideBreakpoint,
  key: keyof NodeProps,
): N {
  const own = node.overrides?.[bp];
  if (!own || !(key in own)) return node;
  const rest = { ...own };
  delete rest[key];
  return dropRedundant(withOverrides(node, { ...node.overrides, [bp]: rest }));
}

/** Every override that restates what the cascade gives, removed (Tablet's against Desktop, then Phone's against the
 *  resolved Tablet). */
export function dropRedundant<N extends Pick<SiteNode, 'props' | 'overrides'>>(node: N): N {
  if (!node.overrides) return node;
  let changed = false;
  const next: NodeOverrides = {};
  for (const bp of ['tablet', 'phone'] as const) {
    const own = node.overrides[bp];
    if (!own) continue;
    const base = inheritedProps({ props: node.props, overrides: next }, bp) as Record<
      string,
      unknown
    >;
    const kept: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(own)) {
      if (v === undefined || same(base[k], v)) changed = true;
      else kept[k] = v;
    }
    next[bp] = kept as NodeProps;
  }
  if (!changed) return node;
  return withOverrides(node, next);
}
