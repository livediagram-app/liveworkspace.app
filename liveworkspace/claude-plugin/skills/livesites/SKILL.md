---
name: livesites
description: Make, change and publish websites in livesites, part of liveworkspace. Use when the person asks for a website, a landing page, a portfolio, a site for a shop, an event or a product, or a blog, or wants to add pages or sections to a site they have, rewrite its words, change its theme, connect a form or articles to it, publish it or take it down.
---

# Websites in livesites

Read the `liveworkspace` skill's loop first. A website is the `site` kind; its editing tools come from
`list_app_tools` with kind "site", and its `guide` there explains pages, sections, themes and publishing. This skill
is the judgement around them.

## A website or a picture of one

A site is a real website people can visit. A wireframe or mockup to discuss before anyone builds it is a design:
use the `livedesign` skill for that.

## Starting one

- **Know what it is for.** Who visits, and the one thing they should do (book, buy, sign up, get in touch). Ask when
  the request does not say and it changes the pages.
- `create_site` starts it from a template, blank or from a description; a name alone is enough, and leaves it with no
  pages until `change_site` starts it. `list_site_templates` shows the templates:
  start from one when it is close, and change its theme and words, rather than from nothing.
- Few pages, each with a job: Home, what is on offer, about, contact. Put the main action in the header and again at
  the end of each page.

## Filling it

- Read it with `read_site` before changing it, then send the changes together in one `change_site` call.
- Ask `list_site_layouts` what a kind's layouts hold before adding a section, rather than guessing from a name.
- **Replace every word of sample text** with the person's real name, offer, prices, hours and address. Never invent a
  fact, a review or a customer: leave the section out, or ask. The answer's checks and
  `read_site` name what is still sample; give a part as null to leave it out.
- Say the most important thing first, in the visitor's words. Short sections, one idea each, and vary their layouts.
- Real pictures make it theirs: use what the person gave you or `list_site_images` holds, add more with
  `upload_site_image`, and describe each for people who can't see it.
- Look at it on a phone as well as a desktop: most visitors arrive on one.

## Content from other apps

A form from a plan, articles from a doc or a design can be connected to a section, so the site follows the original.
Prefer that to copying the words in. Connect only what is meant for the public.

## Publishing

`publish_site` puts the site on the open web, and takes it down again. Do either only when the person asks for it or
agrees to it, never as the last step of making a site. First read the site through once more for sample text left
behind, links that go nowhere and anything private. Afterwards, give them its address.
