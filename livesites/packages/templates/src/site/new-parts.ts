// The words a Features item's optional parts start with, selected to be written over (item-parts.ts).
export type ItemPart = 'subtitle' | 'meta';

export const NEW_PART: Readonly<Record<ItemPart, string>> = {
  subtitle: 'New Subtitle',
  meta: 'New Detail',
};
