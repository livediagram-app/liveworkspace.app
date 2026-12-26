// A run of changes the api failed in the middle of (a 5xx, or no answer), after some had landed: what landed is said,
// so the whole list is never sent again and made twice. Before any has landed the failure throws as ever.
export const PART_WAY = {
  code: 'api_error',
  message:
    'The api failed part way: the next change may or may not have been made, and none after it was. Read what is there before going on.',
} as const;
