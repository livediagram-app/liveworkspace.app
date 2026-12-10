import { VECTOR_EXPORT_OVERRIDES, type Override } from '@liveworkspace/licences/tables';

// Texts for exact package versions this product ships that carry no licence file
// (docs/specs/002-project-scope/third-party-licences.md "Licence texts"), keyed to the version.
export const OVERRIDES: readonly Override[] = [
  {
    package: '@resvg/resvg-wasm',
    version: '2.6.2',
    texts: [{ label: 'LICENSE (resvg-js 2.6.2)', file: 'resvg-js-2.6.2-LICENSE.txt' }],
  },
  // ONNX Runtime Web publishes no licence file to npm; its repository's licence and notices at the tag
  // (Remove Background, docs/specs/009-elements/remove-background.md "The model").
  {
    package: 'onnxruntime-web',
    version: '1.31.1',
    texts: [
      { label: 'LICENSE (onnxruntime 1.31.1)', file: 'onnxruntime-1.31.1-LICENSE.txt' },
      {
        label: 'ThirdPartyNotices (onnxruntime 1.31.1)',
        file: 'onnxruntime-1.31.1-ThirdPartyNotices.txt',
      },
    ],
  },
  // fontkit's dfa and its WOFF2 decoder, in the PDF export (@liveworkspace/vector-export).
  ...VECTOR_EXPORT_OVERRIDES,
];
