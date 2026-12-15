// A tab's Space Settings (docs/specs/011-theme/space-settings.md): its floor, its weather and its time of day, each the
// tab's own. The floor is the tab's `backgroundPattern` (./floors); the weather and the time of day are two optional
// fields whose absence is what every Space showed before they existed (Automatic weather, the day and night cycle), so
// stored Spaces keep their look with no migration. Pure: no DOM.

/** A fixed weather. Automatic is no setting at all (`null` here, an absent field in storage). */
export const TAB_WEATHERS = ['clear', 'clouds', 'rain', 'snow'] as const;
export type TabWeather = (typeof TAB_WEATHERS)[number];

/** The slider's step: quarter hours. */
export const TIME_OF_DAY_STEP = 0.25;

/** What Copy to All Tabs carries from one tab to the others. */
export const SPACE_SETTINGS_KEYS = [
  'backgroundPattern',
  'weather',
  'timeOfDay',
  'opensAs',
] as const;

/**
 * Opens As (docs/specs/012-collaboration/meetings.md "Opens As"): what a tab opens as. Space is no setting at all (an
 * absent field, every tab stored before Meetings); Meeting is the one stored value.
 */
export const TAB_OPENS_AS = ['meeting'] as const;
export type TabOpensAs = 'space' | (typeof TAB_OPENS_AS)[number];

type WithSettings = { weather?: TabWeather; timeOfDay?: number; opensAs?: 'meeting' };

/** The tab's fixed weather, or null for Automatic (absent, or a value this build does not know). */
export function tabWeatherOf(tab: { weather?: unknown }): TabWeather | null {
  return (TAB_WEATHERS as readonly unknown[]).includes(tab.weather)
    ? (tab.weather as TabWeather)
    : null;
}

/** An hour held on the 24 hour clock in quarter hours: 24 wraps to 0, a negative hour wraps back from midnight. */
export function normaliseTimeOfDay(hour: number): number {
  if (!Number.isFinite(hour)) return 0;
  const quarters = Math.round(hour / TIME_OF_DAY_STEP);
  const perDay = 24 / TIME_OF_DAY_STEP;
  return (((quarters % perDay) + perDay) % perDay) * TIME_OF_DAY_STEP;
}

/** The tab's fixed hour, or null for the cycle (absent, or not a finite hour of the day). */
export function tabTimeOfDayOf(tab: { timeOfDay?: unknown }): number | null {
  const h = tab.timeOfDay;
  return typeof h === 'number' && Number.isFinite(h) && h >= 0 && h < 24 ? h : null;
}

/** The tab with its weather set (null: Automatic, the field removed). The same object when nothing changes. */
export function withTabWeather<T extends WithSettings>(tab: T, weather: TabWeather | null): T {
  if (weather === null) {
    if (!('weather' in tab)) return tab;
    const { weather: _cleared, ...rest } = tab;
    return rest as T;
  }
  return tab.weather === weather ? tab : { ...tab, weather };
}

/** The tab held at an hour (null: the cycle, the field removed). The same object when nothing changes. */
export function withTabTimeOfDay<T extends WithSettings>(tab: T, hour: number | null): T {
  if (hour === null) {
    if (!('timeOfDay' in tab)) return tab;
    const { timeOfDay: _cleared, ...rest } = tab;
    return rest as T;
  }
  const next = normaliseTimeOfDay(hour);
  return tab.timeOfDay === next ? tab : { ...tab, timeOfDay: next };
}

/**
 * `target` with `source`'s Space Settings (Copy to All Tabs): each key `source` sets is copied, each it leaves unset is
 * cleared, and nothing else about `target` changes. The same object when they already match.
 */
export function withSpaceSettingsOf<T extends object>(target: T, source: T): T {
  const from = source as Record<string, unknown>;
  const to = target as Record<string, unknown>;
  if (SPACE_SETTINGS_KEYS.every((k) => from[k] === to[k] && k in from === k in to)) return target;
  const next = { ...to };
  for (const key of SPACE_SETTINGS_KEYS) {
    if (from[key] === undefined) delete next[key];
    else next[key] = from[key];
  }
  return next as T;
}

/** What the tab opens as: Meeting only for exactly the stored value, Space for absent or anything else. */
export function tabOpensAsOf(tab: { opensAs?: unknown }): TabOpensAs {
  return tab.opensAs === 'meeting' ? 'meeting' : 'space';
}

/** The tab set to open as `as` (Space: the field removed). The same object when nothing changes. */
export function withTabOpensAs<T extends WithSettings>(tab: T, as: TabOpensAs): T {
  if (as === 'space') {
    if (!('opensAs' in tab)) return tab;
    const { opensAs: _cleared, ...rest } = tab;
    return rest as T;
  }
  return tab.opensAs === 'meeting' ? tab : { ...tab, opensAs: 'meeting' };
}
