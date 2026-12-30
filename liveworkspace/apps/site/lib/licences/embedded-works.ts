import { LUCIDE_WORK, RESVG_WORKS, type EmbeddedWork } from '@liveworkspace/licences/tables';

// The works the bundlers cannot see into, as in every product's table: every emitted binary asset
// must match at least one entry.

const text = (file: string) => [{ label: 'LICENSE', file }];

export const EMBEDDED_WORKS: readonly EmbeddedWork[] = [
  // The media worker's SVG renderer (packages/render-png): resvg 0.34 and its rasteriser, compiled
  // by resvg-js 2.6.2, and the typeface it renders with.
  ...RESVG_WORKS,
  {
    id: 'inter',
    name: 'Inter',
    version: '3.19',
    licence: 'OFL-1.1',
    carrier: 'the media service (font)',
    homepage: 'https://github.com/rsms/inter',
    trigger: { assets: /(^|-)Inter-(Regular\.ttf|Bold\.otf)$/ },
    texts: text('inter-3.19-LICENSE.txt'),
  },
  // The site draws the apps' icons from packages/icons, whose Lucide geometry is vendored source.
  LUCIDE_WORK,
];
