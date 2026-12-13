# Layout text slots

The text slots of every slide and infographic layout, as [Pages for agents](pages-for-agents.md) "Text slots"
reads them from the layout as built: `title`, `subtitle`, `bullets` and `body`, with how many items each list
holds; `figures` are its numbers, times and prices. A stat row, a process, a checklist and a timeline count their
own words in that order (a stat’s value a figure, its caption a body text), and `table` is the layout’s first
table, written row by row. This table is written by, and checked
against the layouts by, `packages/edit-operations/src/pages/layout-text.test.ts` (`UPDATE_LAYOUT_SLOTS=1`
rewrites it; prettier then lines up its columns).

## Slides

| Layout                    | Name                  | Slots                                             |
| ------------------------- | --------------------- | ------------------------------------------------- |
| `slide-cover`             | Cover                 | title, subtitle, body ×8                          |
| `slide-cover-photo`       | Photo Cover           | title, subtitle, body ×6                          |
| `slide-keynote-opener`    | Keynote Opener        | title, body ×4                                    |
| `slide-speaker-intro`     | Speaker Intro         | title, subtitle, body ×5, figures ×3              |
| `slide-opening-question`  | Opening Question      | title, subtitle, body ×7                          |
| `slide-section-opener`    | Section Opener        | title, subtitle, body ×6, figures ×1              |
| `slide-meeting-purpose`   | Why We're Here        | title, subtitle, body ×7                          |
| `slide-agenda`            | Agenda                | title, subtitle, body ×13, figures ×4             |
| `slide-schedule`          | Schedule              | title, body ×17, figures ×8                       |
| `slide-meeting-agenda`    | Meeting Agenda        | title, body ×26, figures ×4                       |
| `slide-objectives`        | Objectives            | title, body ×7                                    |
| `slide-contents`          | Contents              | title, subtitle, body ×12, figures ×6             |
| `slide-time-plan`         | Time Plan             | title, body ×14                                   |
| `slide-programme`         | Programme             | title, body ×19                                   |
| `slide-key-points`        | Key Points            | title, subtitle, bullets ×4, body ×5              |
| `slide-three-ideas`       | Three Ideas           | title, body ×7, figures ×3                        |
| `slide-statement-support` | Statement and Support | title, subtitle, body ×7                          |
| `slide-questions-answers` | Questions and Answers | title, bullets ×3, body ×4                        |
| `slide-key-idea`          | Key Idea              | title, subtitle, body ×5                          |
| `slide-tips`              | Tips                  | title, subtitle, body ×9, figures ×4              |
| `slide-walkthrough`       | Walkthrough           | title, body ×7, figures ×6                        |
| `slide-hero-number`       | Big Number            | title, subtitle, body ×6, figures ×1              |
| `slide-pull-quote`        | Quote                 | title, body ×3, figures ×1                        |
| `slide-customer-story`    | Customer Story        | title, body ×5, figures ×2                        |
| `slide-key-takeaway`      | Key Takeaway          | title, body ×4                                    |
| `slide-announcement`      | Announcement          | title, subtitle, body ×7                          |
| `slide-trusted-by`        | Trusted By            | title, body ×9, figures ×1                        |
| `slide-change`            | The Change            | title, body ×5, figures ×3                        |
| `slide-full-bleed-photo`  | Full Bleed Photo      | title, subtitle, body ×2                          |
| `slide-photo-words`       | Photo and Words       | title, subtitle, body ×7                          |
| `slide-photo-gallery`     | Photo Gallery         | title, body ×4                                    |
| `slide-product-shot`      | Product Shot          | title, subtitle, body ×4, figures ×3              |
| `slide-screenshot`        | Screenshot            | title, body ×1                                    |
| `slide-before-after`      | Before and After      | title, body ×6, figures ×3                        |
| `slide-photo-story`       | Photo Story           | title, body ×4, figures ×3                        |
| `slide-poster-headline`   | Headline Poster       | title, subtitle, body ×2, figures ×1              |
| `slide-poster-number`     | Number Poster         | title, subtitle, body ×1, figures ×1              |
| `slide-poster-picture`    | Picture Poster        | title, subtitle, body ×5                          |
| `slide-quote-card`        | Quote Card            | title, body ×3, figures ×1                        |
| `slide-poster-launch`     | Launch Poster         | title, body ×4                                    |
| `slide-social-post`       | Social Post           | title, subtitle, body ×5, figures ×1              |
| `slide-event-card`        | Event Card            | title, subtitle, body ×8, figures ×2              |
| `slide-chart-headline`    | Chart and Headline    | title, body ×3, figures ×1                        |
| `slide-trend-benchmark`   | Trend and Benchmark   | title, body ×5, figures ×3                        |
| `slide-three-numbers`     | Three Numbers         | title, body ×11, figures ×3                       |
| `slide-goal-scorecard`    | Goal Scorecard        | title, body ×17, figures ×4                       |
| `slide-ranked-bars`       | Ranked Bars           | title, subtitle, body ×2                          |
| `slide-share-of-total`    | Share of Total        | title, subtitle, body ×6, figures ×4              |
| `slide-figures-table`     | Table of Figures      | title, body ×2, table                             |
| `slide-four-steps`        | Four Steps            | title, body ×15, figures ×4                       |
| `slide-how-to`            | How-To                | title, subtitle, bullets ×3, body ×12, figures ×5 |
| `slide-funnel-stages`     | Funnel                | title, subtitle, body ×10, figures ×5             |
| `slide-cycle-ring`        | Cycle                 | title, body ×11, figures ×8                       |
| `slide-decision-flow`     | Decision Flow         | title, body ×13, figures ×2                       |
| `slide-checklist`         | Checklist             | title, body ×16, figures ×1                       |
| `slide-who-does-what`     | Who Does What         | title, body ×17, figures ×4                       |
| `slide-roadmap-lanes`     | Roadmap               | title, body ×25, figures ×4                       |
| `slide-milestone-story`   | Milestones            | title, body ×12, figures ×6                       |
| `slide-horizons`          | Now, Next, Later      | title, body ×16                                   |
| `slide-gantt-plan`        | Project Plan          | title, body ×25                                   |
| `slide-countdown`         | Countdown             | title, body ×12, figures ×1                       |
| `slide-key-dates`         | Key Dates             | title, body ×13, figures ×4                       |
| `slide-phase-band`        | Phases                | title, body ×15                                   |
| `slide-priority-matrix`   | Priority Matrix       | title, subtitle, body ×23                         |
| `slide-sweet-spot`        | Sweet Spot            | title, subtitle, body ×9, figures ×1              |
| `slide-hub-spokes`        | Hub and Spokes        | title, body ×13                                   |
| `slide-spectrum-scale`    | Spectrum              | title, body ×15                                   |
| `slide-pillars`           | Pillars               | title, body ×12                                   |
| `slide-formula`           | Formula               | title, body ×9                                    |
| `slide-structure`         | Structure             | title, body ×15                                   |
| `slide-options-compared`  | Options Compared      | title, body ×18, figures ×3                       |
| `slide-head-to-head`      | Head to Head          | title, body ×18, figures ×2                       |
| `slide-feature-matrix`    | Feature Matrix        | title, subtitle, body ×2, table                   |
| `slide-pricing-plans`     | Pricing Plans         | title, body ×17, figures ×3                       |
| `slide-swot`              | SWOT                  | title, body ×22                                   |
| `slide-persona`           | Persona               | title, subtitle, body ×9                          |
| `slide-spec-sheet`        | Spec Sheet            | title, subtitle, body ×18, figures ×1             |
| `slide-summary`           | Summary               | title, body ×6, figures ×3                        |
| `slide-cta`               | Call to Action        | title, body ×3                                    |
| `slide-next-steps`        | Next Steps            | title, subtitle, body ×11                         |
| `slide-team`              | Team                  | title, subtitle, body ×12                         |
| `slide-team-three`        | Team of Three         | title, body ×9                                    |
| `slide-contact`           | Contact               | title, subtitle, body ×3, figures ×1              |
| `slide-questions`         | Questions             | title, subtitle                                   |
| `slide-closing`           | Thank You             | title, body ×2                                    |
| `slide-thanks-image`      | Thank You and Image   | title, subtitle, body ×1                          |
| `slide-resources`         | Resources             | title, body ×8                                    |

## Infographics

| Layout                 | Name                  | Slots                                       |
| ---------------------- | --------------------- | ------------------------------------------- |
| `title`                | Title Page            | title, subtitle, body ×8                    |
| `big-number`           | Big Number            | title, body ×2, figures ×1                  |
| `key-stats`            | Key Stats             | title, subtitle, body ×7, figures ×6        |
| `process`              | Process               | title, subtitle, body ×8, figures ×4        |
| `timeline`             | Timeline              | title, subtitle, body ×10, figures ×5       |
| `comparison`           | Comparison            | title, subtitle, body ×9                    |
| `chart-story`          | Chart Story           | title, subtitle, body ×5, figures ×1        |
| `quote`                | Quote                 | title, body ×2, figures ×1                  |
| `team`                 | Team                  | title, subtitle, body ×12                   |
| `facts-grid`           | Facts Grid            | title, subtitle, body ×7, figures ×5        |
| `checklist`            | Checklist             | title, subtitle, bullets ×3, body ×4        |
| `event`                | Event                 | title, subtitle, body ×4                    |
| `section-divider`      | Section Divider       | title, subtitle, body ×7, figures ×9        |
| `poster`               | Poster                | title, subtitle, body ×1                    |
| `survey-results`       | Survey Results        | title, subtitle, body ×4, figures ×3        |
| `progress-report`      | Progress Report       | title, subtitle, body ×5, figures ×4        |
| `roadmap`              | Roadmap               | title, subtitle, body ×12                   |
| `profile`              | Profile               | title, subtitle, body ×4, figures ×3        |
| `pros-cons`            | Pros and Cons         | title, subtitle, body ×11                   |
| `before-after`         | Before and After      | title, subtitle, body ×9, figures ×1        |
| `feature-matrix`       | Feature Matrix        | title, subtitle, body ×9                    |
| `announcement`         | Announcement          | title, subtitle, body ×2                    |
| `did-you-know`         | Did You Know?         | title, subtitle, body ×1                    |
| `save-the-date`        | Save the Date         | title, body ×5, figures ×1                  |
| `pictogram`            | Pictogram             | title, subtitle, body ×2, figures ×1        |
| `ranking`              | Ranking               | title, subtitle, body ×6, figures ×10       |
| `cycle`                | Cycle                 | title, subtitle, body ×8                    |
| `funnel`               | Funnel                | title, subtitle, body ×8, figures ×4        |
| `report-cover`         | Report Cover          | title, subtitle, body ×6, figures ×4        |
| `magazine-cover`       | Magazine Cover        | title, body ×9, figures ×1                  |
| `proposal-cover`       | Proposal Cover        | title, subtitle, body ×14, figures ×1       |
| `certificate`          | Certificate           | title, subtitle, body ×7                    |
| `question-cover`       | Big Question          | title, body ×9, figures ×3                  |
| `foreword`             | Foreword              | title, subtitle, body ×3                    |
| `programme-cover`      | Programme Cover       | title, subtitle, body ×17                   |
| `agenda`               | Agenda                | title, subtitle, body ×20, figures ×8       |
| `contents`             | Contents              | title, subtitle, body ×14, figures ×12      |
| `meeting-agenda`       | Meeting Agenda        | title, body ×34, figures ×16                |
| `objectives`           | Objectives            | title, body ×13                             |
| `course-outline`       | Course Outline        | title, subtitle, body ×19, figures ×7       |
| `in-this-issue`        | In This Issue         | title, subtitle, body ×12, figures ×4       |
| `event-schedule`       | Conference Schedule   | title, subtitle, body ×8, table             |
| `top-tips`             | Top Tips              | title, subtitle, body ×21, figures ×6       |
| `questions`            | Questions and Answers | title, subtitle, body ×18, figures ×1       |
| `explain-myths-facts`  | Myths and Facts       | title, subtitle, body ×15                   |
| `explain-glossary`     | Glossary              | title, subtitle, body ×26                   |
| `values`               | Our Values            | title, subtitle, body ×19, figures ×5       |
| `key-ideas`            | Key Ideas             | title, subtitle, body ×9, figures ×3        |
| `explainer`            | Explainer             | title, subtitle, body ×14                   |
| `gig-poster`           | Gig Poster            | title, body ×8, figures ×2                  |
| `research-poster`      | Research Poster       | title, body ×17                             |
| `coming-soon`          | Coming Soon           | title, body ×5, figures ×1                  |
| `exhibition`           | Exhibition            | title, body ×13                             |
| `travel-poster`        | Travel                | title, subtitle, body ×7, figures ×4        |
| `hiring`               | We're Hiring          | title, body ×13                             |
| `big-sale`             | Big Sale              | title, body ×9, figures ×1                  |
| `motivational`         | Motivational          | title, body ×6                              |
| `kpi-dashboard`        | KPI Dashboard         | title, subtitle, body ×5, figures ×8        |
| `trend-story`          | Trend Story           | title, subtitle, body ×11, figures ×1       |
| `market-share`         | Market Share          | title, subtitle, body ×2, figures ×1, table |
| `stat-mosaic`          | Stat Mosaic           | title, subtitle, body ×6, figures ×5        |
| `staircase`            | Staircase             | title, subtitle, body ×10, figures ×5       |
| `customer-journey`     | Customer Journey      | title, subtitle, body ×19                   |
| `project-plan`         | Project Plan          | title, subtitle, body ×22, figures ×9       |
| `decision-flow`        | Decision Flow         | title, subtitle, body ×8, figures ×3        |
| `how-to`               | How-To                | title, subtitle, body ×15, figures ×6       |
| `versus`               | Versus                | title, subtitle, body ×10                   |
| `pricing-tiers`        | Pricing Tiers         | title, subtitle, body ×25, figures ×3       |
| `swot`                 | SWOT                  | title, bullets ×12, body ×12                |
| `effort-impact`        | Effort vs Impact      | title, subtitle, body ×17, figures ×14      |
| `scorecard`            | Scorecard             | title, subtitle, body ×20, figures ×3       |
| `spectrum`             | Spectrum              | title, subtitle, body ×22                   |
| `venn`                 | Venn                  | title, subtitle, body ×12                   |
| `three-options`        | Three Options         | title, subtitle, body ×19                   |
| `org-chart`            | Org Chart             | title, subtitle, body ×20                   |
| `testimonials`         | Testimonials          | title, subtitle, body ×10                   |
| `meet-the-speakers`    | Meet the Speakers     | title, subtitle, body ×13, figures ×4       |
| `employee-spotlight`   | Spotlight             | title, subtitle, body ×10                   |
| `persona`              | Persona               | title, subtitle, body ×12                   |
| `shout-outs`           | Shout-outs            | title, subtitle, body ×10                   |
| `carousel-cover`       | Carousel Cover        | title, body ×7, figures ×1                  |
| `milestone`            | Milestone             | title, subtitle, body ×4, figures ×1        |
| `behind-the-scenes`    | Behind the Scenes     | title, body ×8                              |
| `countdown`            | Countdown             | title, body ×8, figures ×3                  |
| `product-spotlight`    | Product Spotlight     | title, subtitle, body ×4, figures ×1        |
| `giveaway`             | Giveaway              | title, subtitle, body ×6, figures ×3        |
| `welcome`              | Welcome Aboard        | title, subtitle, body ×6                    |
| `explain-how-it-works` | How It Works          | title, subtitle, body ×10, figures ×9       |
| `explain-anatomy`      | Anatomy               | title, subtitle, body ×12                   |
| `explain-formula`      | Formula Explained     | title, body ×18, figures ×3                 |
