// The Tab type (docs/specs/006-design/design-structure.md): the shared model's tab over a design's elements and pages,
// and the pictures and models its pages hold.
import type { Photo } from '@livedesign/photo-engine';
import type { Model } from '@livedesign/model-engine';
import type { Tab as SharedTab } from '@liveworkspace/design-model/tab-type';
import type { Element } from './element-types';
import type { Page } from './page';

export type Tab = SharedTab<Element, Page> & {
  // The pictures of the tab's photo pages, by page id (docs/specs/031-photo/photo-store.md): each
  // photo's size and layer stack, its pixels named by blob id. Read via `photosOf`; synced layer by
  // layer (the `photo` room op), never in a `tab-meta` patch.
  photos?: Record<string, Photo>;
  // The models of the tab's model pages, by page id (docs/specs/032-model/model-pages.md): each one's parts and
  // plate. Read via `modelsOf`; synced part by part (the `model` room op), never in a `tab-meta` patch.
  models?: Record<string, Model>;
};
