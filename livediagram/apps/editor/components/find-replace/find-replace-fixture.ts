// Elements and tabs for Find & Replace's tests: one of each kind it searches, and the kinds it never does.
import type { Element, Tab, TextRun } from '@livediagram/document';

const at = { x: 0, y: 0, width: 120, height: 60 };

export const shape = (id: string, label: string, extra: Record<string, unknown> = {}) =>
  ({ id, type: 'shape', shape: 'square', ...at, label, ...extra }) as Element;

export const rich = (id: string, runs: TextRun[], extra: Record<string, unknown> = {}) =>
  ({
    id,
    type: 'shape',
    shape: 'square',
    ...at,
    label: runs.map((r) => r.text).join(''),
    richText: runs,
    ...extra,
  }) as Element;

export const text = (id: string, label: string, extra: Record<string, unknown> = {}) =>
  ({ id, type: 'text', ...at, label, ...extra }) as Element;

export const sticky = (id: string, label: string) =>
  ({ id, type: 'sticky', ...at, label }) as Element;

export const arrow = (id: string, label: string) =>
  ({
    id,
    type: 'arrow',
    from: { kind: 'free', x: 0, y: 0 },
    to: { kind: 'free', x: 100, y: 0 },
    label,
  }) as unknown as Element;

export const frame = (id: string, label: string) =>
  ({ id, type: 'shape', shape: 'frame', ...at, label }) as Element;

export const boundary = (id: string, label: string) =>
  ({ id, type: 'shape', shape: 'boundary', ...at, label }) as Element;

export const card = (id: string, title: string, subtitle: string, body: string) =>
  ({
    id,
    type: 'shape',
    shape: 'card',
    ...at,
    pageTitle: title,
    pageSubtitle: subtitle,
    label: body,
  }) as Element;

export const table = (id: string, cells: string[][], extra: Record<string, unknown> = {}) =>
  ({ id, type: 'table', ...at, cells, ...extra }) as Element;

export const codeBlock = (id: string, code: string) =>
  ({ id, type: 'shape', shape: 'code-block', ...at, code }) as Element;

export const image = (id: string, alt: string) =>
  ({ id, type: 'image', ...at, src: 'x.png', alt, label: alt }) as unknown as Element;

export const tab = (id: string, elements: Element[], extra: Record<string, unknown> = {}) =>
  ({ id, name: `Tab ${id}`, elements, ...extra }) as unknown as Tab;
