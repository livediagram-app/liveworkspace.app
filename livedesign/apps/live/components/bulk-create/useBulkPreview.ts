// Bulk Create's Preview (docs/specs/007-editor/bulk-create.md "3. Preview and Create"): while on, the template draws
// one of the first rows' values in place, as this screen's own drawing (a quiet local preview: nothing saved or sent).
// A picture field shows its row's picture when the browser can load it, else the template's. Gone when turned off,
// when what it shows changes, and when the view closes.
import { useEffect, useRef, useState } from 'react';
import {
  bulkRowValues,
  layOutPages,
  pagesOf,
  withBulkValue,
  type BulkData,
  type BulkFields,
  type BulkPicture,
  type BulkTarget,
  type Tab,
  type TextElement,
} from '@livedesign/design';
import { downloadImage } from '@liveworkspace/workbench/lib/image-search/pick';
import { blobToDataUrl } from '@liveworkspace/workbench/lib/blob-data-url';
import { clearLocalPreview, localPreview, setLocalPreview } from '@/lib/drag-preview';
import type { MeasureTextBlock } from '@/lib/text-hug';
import { fitBulkText } from './bulk-fit';
import { isBulkPictureUrl } from './bulk-pictures';

// The largest picture Preview draws from a data URL: a preview, not the stored copy.
const PREVIEW_PICTURE_MAX_BYTES = 8 * 1024 * 1024;

const clearOurs = () => {
  if (localPreview()?.quiet) clearLocalPreview();
};

export function useBulkPreview({
  on,
  row,
  tab,
  templateId,
  data,
  fields,
  targets,
  measure,
}: {
  on: boolean;
  // The row shown, from 0.
  row: number;
  tab: Tab;
  templateId: string;
  data: BulkData | null;
  fields: BulkFields;
  targets: readonly BulkTarget[];
  measure: (el: TextElement) => MeasureTextBlock;
}): void {
  // Pictures loaded for Preview, by address: a data URL, or null when it did not load.
  const cache = useRef(new Map<string, string | null>());
  const [loadedTick, setLoadedTick] = useState(0);

  const values = on && data ? data.rows[row] : undefined;
  useEffect(() => {
    if (!values || !data) return;
    // The picture fields' addresses this row needs and has not loaded yet.
    const kinds = new Map(targets.map((t) => [t.id, t.kind]));
    const wanted = Object.entries(fields)
      .filter(([id, c]) => kinds.get(id) === 'picture' && data.columns.includes(c))
      .map(([, c]) => (values[data.columns.indexOf(c)] ?? '').trim())
      .filter((url) => isBulkPictureUrl(url) && !cache.current.has(url));
    if (wanted.length === 0) return;
    let live = true;
    for (const url of wanted) {
      cache.current.set(url, null);
      void downloadImage(url).then(async (blob) => {
        if (typeof blob !== 'string' && blob.size <= PREVIEW_PICTURE_MAX_BYTES)
          cache.current.set(url, await blobToDataUrl(blob));
        if (live) setLoadedTick((n) => n + 1);
      });
    }
    return () => {
      live = false;
    };
  }, [values, data, fields, targets]);

  useEffect(() => {
    if (!values || !data) {
      clearOurs();
      return;
    }
    const pictures = new Map<string, BulkPicture>();
    for (const [url, dataUrl] of cache.current)
      if (dataUrl) pictures.set(url, { imageId: dataUrl });
    const rowValues = bulkRowValues(fields, targets, data.columns, values, pictures);
    if (rowValues.size === 0) {
      clearOurs();
      return;
    }
    const page = layOutPages(pagesOf(tab)).find((p) => p.id === templateId);
    if (!page) return;
    const next = tab.elements.map((el) => {
      const value = rowValues.get(el.id);
      if (!value) return el;
      const valued = withBulkValue(el, value);
      return valued.type === 'image' ? valued : fitBulkText(valued, el, page.rect, measure).el;
    });
    setLocalPreview(tab.id, next, tab.elements, { quiet: true });
  }, [values, data, fields, targets, tab, templateId, measure, loadedTick]);

  useEffect(() => clearOurs, []);
}
