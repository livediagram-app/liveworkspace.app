// Publishing's numbers (docs/specs/040-publishing/blueprints/publish-api.md "Constants").

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Builds whose files are kept for Roll Back. */
export const KEEP_BUILDS = 10;
/** And of the timed changes' own, which nobody rolls back to, for visitors still on one. */
export const KEEP_TIMED_BUILDS = 3;
/** A timed change whose publish failed is tried again this often, and going up for this long (timed-changes.md
 *  "Dates"); coming down has no end. */
export const TIMED_RETRY_MS = 20 * MINUTE;
export const TIMED_UP_FOR_MS = DAY;
/** The owner hears again of one that still should have come down. */
export const TIMED_MAIL_EVERY_MS = DAY;
/** An every-year change's words are checked this long before it goes up. */
export const TIMED_CHECK_BEFORE_MS = 7 * DAY;
/** One taken down still shows its card this long. */
export const TIMED_DOWN_SHOWN_MS = 7 * DAY;
/** Words from outside wait this long for a person. */
export const ASK_FOR_MS = 7 * DAY;
/** Publishes (and Roll Backs) one site may make in an hour. */
export const PUBLISH_PER_HOUR = 60;
/** Of those, how many the site's rules may make, so a person can always publish (automations.md "Publish Site"). */
export const RULE_PUBLISH_PER_HOUR = 20;
/** At most one publish from connected content changing in this long, whichever of the site's rules hears it. */
export const CONNECTED_PUBLISH_EVERY_MS = 10 * MINUTE;
/** How long a rule waits for a publish already under way. */
export const RUNNING_WAIT_MS = 2 * MINUTE;
/** Problems kept of a stopped publish, for the panel. */
export const STOPPED_PROBLEMS_MAX = 10;
/** Where each rule's last stopped publish is kept in publish_meta, before the rule's key, so two stopped at one moment
 *  are both kept. */
export const STOPPED = 'stopped:';
/** Stopped publishes the panel is sent, the newest: one for each rule since the last that went live. */
export const STOPPED_SHOWN_MAX = 20;
/** How long a name given up by Change Address redirects, and stays the site's. */
export const NAME_HOLD_MS = 30 * DAY;
/** How long an unpublished site keeps its name, and its published files. */
export const UNPUBLISHED_RELEASE_MS = 30 * DAY;
/** Check Again asks Cloudflare at most this often. */
export const DOMAIN_CHECK_FLOOR_MS = 10_000;
// A custom domain not Live this long after it was added is released (custom-domains.md).
export const DOMAIN_UNVERIFIED_RELEASE_MS = 7 * DAY;
/** Reports are kept this long. */
export const REPORT_KEEP_MS = 90 * DAY;
/** The automatic hold: this many networks reporting one free site within the window, one of them seriously. */
export const HOLD_NETWORKS = 3;
export const HOLD_WINDOW_MS = DAY;
/** Reports one network may send in an hour. */
export const REPORTS_PER_NETWORK_HOUR = 5;
/** Files uploaded at once. */
export const UPLOAD_BATCH = 8;
/** History rows the panel shows. */
export const HISTORY_SHOWN = 20;
/** A picture the build fetches may be this big, and no bigger. */
export const PICTURE_MAX_BYTES = 25 * 1024 * 1024;
/** Pictures one site may publish. */
export const PICTURES_MAX = 300;
/** Background videos one site may publish (each up to PICTURE_MAX_BYTES). */
export const VIDEOS_MAX = 12;
/** How long the build waits for a picture or a font from elsewhere. */
export const FETCH_TIMEOUT_MS = 15_000;

export const HOUR_MS = HOUR;

/** Sites whose published files the daily run deletes, and how many at once. Safe range 50 to 500: each is a call to its
 *  site's own object, inside one scheduled run's subrequests and its 15 minutes. */
export const FILES_SWEEP_A_DAY = 200;
export const FILES_SWEEP_AT_ONCE = 5;
/** Custom hostnames left at Cloudflare that one daily run asks it to delete. */
export const LEFT_HOSTNAMES_A_DAY = 100;
/** Emails about a hold, a takedown or a restore that one daily run sends. */
export const OWED_MAIL_A_DAY = 100;
/** How long a send of one may take before another may try: past the email's own 10 s and the reads before it. */
export const MAIL_HOLD_MS = 5 * MINUTE;
