# Publishing blueprint defaults

One row per default applied where a spec is silent or qualitative.

| #   | Blueprint      | Spec silence                              | Default applied                                                                                        |
| --- | -------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| P1  | publish-api    | Where a site's publish state lives        | The site's own Durable Object (history) and one `SiteRegistry` Durable Object (names, pointers); no D1 |
| P2  | publish-api    | How the host learns of a publish          | KV, written only by the registry, read by the host behind a 30 s cache                                 |
| P3  | publish-api    | How progress reaches the panel            | NDJSON events on the publish request itself, no second channel                                         |
| P4  | site-build     | Picture widths                            | 480, 768, 1080, 1440, 1920, never wider than the original                                              |
| P5  | site-build     | The `src` of a picture with a `srcset`    | Its 1080 variant, else its largest                                                                     |
| P6  | site-build     | The section class name                    | `.s-` and six hex characters of the section id's hash                                                  |
| P7  | site-build     | The speed model                           | 4G: 150 ms RTT, 1.6 Mbps, 100 ms edge TTFB, CPU slowdown 4                                             |
| P8  | host           | Picture quality and formats               | Quality 80; AVIF, else WebP, else the original's format, by `Accept`                                   |
| P9  | host           | In-memory cache of KV reads               | 30 s per isolate, misses included                                                                      |
| P10 | host           | Local port                                | 3820 (agents' block), inspector 9839                                                                   |
| P11 | custom-domains | Certificate validation method             | HTTP DCV, `min_tls_version` 1.2                                                                        |
| P12 | custom-domains | How often an open panel rechecks a domain | Every 30 s while not Live, Check Again at most every 10 s                                              |
| P13 | abuse          | Report rate per network                   | 5 an hour                                                                                              |
| P15 | publish-panel  | How far off its shape a picture may be    | 2% of the ratio, under a pixel at favicon size; past it the crop is offered                            |
| P16 | publish-panel  | The size a crop is kept at                | A favicon up to 512 by 512 (PNG), a social picture up to 1200 by 630 (JPEG), never enlarged            |
| P14 | publish-panel  | When the changes count refreshes          | On open, after a publish, and 3 s after the editor's last save                                         |
| P17 | site-dashboard | Where the counts live                     | The site's own Durable Object, so deleting the site deletes them                                       |
| P18 | site-dashboard | How long views gather                     | 10 s in each running copy of the host                                                                  |
| P19 | site-dashboard | Which day a view is                       | The UTC day                                                                                            |
| P21 | timed-changes  | How often a failed one is tried           | Every 20 minutes: 24 hours going up, without end coming down                                           |
| P22 | timed-changes  | How many timed builds are kept            | The last 3, apart from the 10 of people's                                                              |
| P23 | timed-changes  | How long a question waits                 | 7 days, and 10 answers are shown                                                                       |
| P24 | timed-changes  | The time zone of a new one                | The zone of the site's other timed changes, else its maker's                                           |
| P20 | site-dashboard | Who sees the numbers                      | Who may publish: an Editor of the whole site, signed in                                                |
| P25 | publish-api    | How many sites lose their files a day     | 200, 5 at a time, oldest first                                                                         |
| P26 | publish-api    | Whose address a hold's email goes to      | The site's owner now, as the site knows them, not whoever published last                               |
| P27 | publish-api    | An email that may have gone (a timeout)   | Sent again: a second copy is better than none                                                          |
| P28 | enquiries      | How many a site keeps, and how large      | 5,000, 96 KB each                                                                                      |
| P29 | enquiries      | When a failed place is tried again        | Only after a limit: the next UTC day, or an hour for a connection's cap                                |
| P30 | enquiries      | What a form's own rule is called          | "Enquiries from <page>", numbered when taken                                                           |
| P31 | enquiries      | Which setting a moved form goes by        | The live build's, else the saved site's                                                                |
| P32 | enquiries      | Whether an API token may read them        | Never                                                                                                  |
