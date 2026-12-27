// A guarded save the api refused because someone else saved the tab since the copy it was made over (each product's
// docs/specs/006-*/delta-saves.md "A save over a newer copy"). Nothing was written: the autosave reads the tab again,
// puts the unsaved edits on top and saves that.
export class TabStaleError extends Error {
  readonly tabId: string;
  constructor(tabId: string) {
    super('save tab refused: a newer copy is stored');
    this.name = 'TabStaleError';
    this.tabId = tabId;
  }
}
