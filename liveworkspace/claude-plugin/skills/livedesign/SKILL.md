---
name: livedesign
description: Design logos and wireframes in livedesign, part of liveworkspace. Use when the person asks for a logo, a wordmark or brand mark, a wireframe or mockup of an app screen, a website or a dashboard, a set of screens for a flow, or reusable components, or wants to change, restyle or comment on a design they already have.
---

# Designs in livedesign

Read the `liveworkspace` skill's loop first. A design is the `design` kind; its editing tools come from
`list_app_tools` with kind "design", and its `guide` there explains tabs, pages, layouts and elements. This skill is
the judgement around them.

## Logo or screens

- **A logo:** a design with a logo tab, then several artboards in one `change_design_pages` call: three or four
  directions side by side (a wordmark, a symbol with the name, a monogram) serve the person better than one guess.
  Keep each to two colours and one typeface, and make sure it still reads small.
- **Screens:** a wireframe tab for a phone or a browser, then one page per screen of the flow (sign in, list,
  detail, settings), named for the screen. A logo and screens never share a tab: give each its own.
- **A head start:** `list_design_templates` has ready pages for logos, mobile apps, websites and dashboards; start
  from one when it is close.

## Filling pages

- Layouts arrive with sample text. `read_design` with the pages view lists each element's ref and text: replace all
  of it with `update_design`, using the person's real product name, copy and data.
- Wireframes are about structure: real labels and real content lengths, consistent spacing, one primary action per
  screen. Leave colour and pictures for later unless asked.
- Icons from `search_design_icons`; pictures from `list_design_images`, or added with `upload_design_image`.
- A header, a button or a card that repeats across screens: make it a component (`change_design_components`) so a
  change to it reaches every screen.

## Changing an existing design

Read it first, change only the pages asked about, and use `style_item` to change its theme or finish without
touching the content. Leave questions on an element with `change_design_threads`.
