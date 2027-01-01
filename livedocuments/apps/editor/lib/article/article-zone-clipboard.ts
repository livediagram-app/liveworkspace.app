// Drawings and objects on the clipboard with the writing, bound to livedocuments's elements and its clipboard text
// (@liveworkspace/article/article-zone-clipboard has how a copy carries them and what a paste refuses).
import { zoneClipboard, type ZoneClipboard } from '@liveworkspace/article/article-zone-clipboard';
import { sayInArticle } from '@liveworkspace/document-editor/lib/article/article-caps-notice';
import { isInTable } from 'prosemirror-tables';
import type { Element } from '@livedocuments/document';
import type { ArticleEditorProps } from '@/components/canvas/article/article-editor-types';
import {
  MAX_CLIPBOARD_BYTES,
  MAX_CLIPBOARD_ELEMENTS,
  parseElementsPayload,
  serialiseElements,
  stripIdentity,
} from '@/lib/clipboard-payload';
import { articleClipboardSerializer } from './article-clipboard-lists';
import { articleSchema } from './article-schema';

export function articleZoneClipboard(
  paste: Parameters<typeof zoneClipboard>[2],
  props: () => Pick<ArticleEditorProps, 'flow' | 'zonePaste'>,
  flush: () => void,
): ZoneClipboard<Element> {
  return zoneClipboard<Element>(
    {
      app: 'livedocuments',
      contents: (id) => {
        const { flow, zonePaste } = props();
        const held = zonePaste.contents(flow, id);
        // A copy carries no comment or assigned action, as the canvas's does not.
        return held && { ...held, elements: held.elements.map(stripIdentity) };
      },
      write: serialiseElements,
      read: parseElementsPayload,
      most: { elements: MAX_CLIPBOARD_ELEMENTS, bytes: MAX_CLIPBOARD_BYTES },
      refuse: (count, view) => (isInTable(view.state) ? 'table' : props().zonePaste.refuse(count)),
      textBox: () => props().zonePaste.textBox(props().flow),
      flush,
      say: sayInArticle,
    },
    // Copied list items keep their <ul> or <ol>, so a rich editor pastes them as a list.
    articleClipboardSerializer,
    paste,
    articleSchema,
  );
}
