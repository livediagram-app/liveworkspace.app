---
name: livediagram
description: Draw and edit diagrams in livediagram, part of liveworkspace. Use when the person asks to draw, map, sketch or visualise something as a diagram (a flowchart, process map, architecture or cloud diagram, org chart, mind map, swimlanes, state machine, C4 model, sequence or ER diagram, SWOT, roadmap, retrospective or whiteboard), to tidy, extend or restyle a diagram, to export one as SVG, PNG or Mermaid, or to bring one in from Mermaid, PlantUML, Excalidraw or draw.io.
---

# Diagrams in livediagram

Read the `liveworkspace` skill's loop first. A diagram is the `diagram` kind; its editing tools come from
`list_app_tools` with kind "diagram", and its `guide` there explains the graph argument, the layouts, raw elements
and looks. This skill is the judgement around them.

## Choose how to build it

1. **A standard artefact that is not boxes and arrows** (a SWOT, a gantt, a roadmap, a retrospective and the like):
   `list_diagram_templates`, then start from that template and fill in the person's real labels with
   `update_diagram`. Leaving sample text behind is the commonest failure.
2. **Anything that is nodes and edges** (flows, architecture, org charts, mind maps, swimlanes, cycles, C4): the
   graph argument (nodes and edges by id, or Mermaid text) on a tab of `create_diagram`, on `add_diagram_tab` or on
   `update_diagram`. The server lays it out, sizes the boxes and routes the lines; you choose the layout style that
   matches the subject (a flow, a tree, a mind map, lanes, a cycle, a C4 level).
3. **Free placement the graph cannot say** (charts, tables, stickies, an annotated canvas): raw elements, with the
   element schema (`livediagram://schema/elements`) open.
4. **They already have it elsewhere:** `import_diagram` takes Mermaid, PlantUML, Excalidraw or draw.io as it is.

## What makes a good diagram

- **Right altitude.** Seven to fifteen nodes reads at a glance. More than about twenty-five: split it into tabs
  (an overview and one tab per area) rather than one crowded canvas. A C4 model is exactly that: one level a tab.
- **Short labels.** A node's label is a heading; detail goes in its note. Name steps as verb phrases ("Check
  stock"), things as nouns ("Orders DB").
- **Real shapes for real meaning.** Starts and ends, decisions, people's roles in an org chart: the guide says which
  shape or field carries each. Label the branches out of a decision ("yes", "no").
- **Icons where they help recognition.** Architecture reads faster with the real product marks: find them with
  `search_diagram_icons` (AWS, databases, queues, SaaS tools).
- **Look by audience.** Leave the look out and the server picks one from the content; pick one yourself only when
  the person asks for a tone (formal for a board pack, hand-drawn for a workshop). `livediagram://guide/styles`
  says which suits what, and `style_item` changes it later without touching the content.

## Changing an existing diagram

- Read it first: `read_diagram` gives each element's ref, label and arrows.
- Make targeted edits (`update_diagram` with ops or edits on those refs): they keep every icon, colour and comment.
  Rebuild a tab only when the person asks to start again.
- After a write, act on any crossing or overlap warning: the answer names the call that fixes it, and "tidy"
  untangles a graph.
- Agents' changes are listed by `list_diagram_changes`; `revert_diagram_change` undoes one if a change went wrong.

## Handing it over

- Give the link and a one-line summary of what is on it.
- For a README, a pull request or another tool, `export_diagram` answers SVG, PNG or Mermaid.
- Comment on an element with `change_diagram_threads` when a question is for a person, not for you to settle.
