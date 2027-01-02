// A drawing's nodes (@liveworkspace/design-model's device-body-drawing.ts) as React's own SVG elements.
import { createElement, type ReactNode } from 'react';
import type { SvgNode } from '@liveworkspace/design-model/device-body-drawing';

export const svgNodes = (nodes: readonly SvgNode[]): ReactNode[] =>
  nodes.map(({ tag, attrs, children }, i) =>
    createElement(tag, { key: i, ...attrs }, ...(children ? svgNodes(children) : [])),
  );
