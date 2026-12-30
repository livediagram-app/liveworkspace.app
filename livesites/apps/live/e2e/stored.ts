// The api's answers the e2e specs read back from inside the page, typed where their JSON is parsed.
// Type-only: a page.evaluate callback runs in the browser, so these types are all a spec can bring.

/** GET /sites/:id, as far as the specs read it. */
export type StoredSiteItem = { site?: { tabs?: { id: string; name: string }[] } };

/** GET /sites/:id/tabs/:tabId, its elements typed by the spec reading them. */
export type StoredTab<E = unknown> = { tab?: { elements?: E[] } & Record<string, unknown> };
