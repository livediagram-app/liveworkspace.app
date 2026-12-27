import { describe, expect, it } from 'vitest';
import { graphFromMermaid } from './graph-input';
import { mermaidFromTab, parseMermaid, startsWithMermaidHeader } from './mermaid';
import { isSequenceDiagram, parseSequenceDiagram } from './mermaid-sequence';
import type { Element } from './index';

// Mermaid as it is found in READMEs and answers (docs/specs/020-import-export/mermaid.md "What wraps the text" and
// "Flowchart syntax coverage"): every case here once lost a node, an edge or a word, or drew a stray box.

const read = (text: string) => {
  const r = graphFromMermaid(text);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const labels = (text: string) => read(text).graph.nodes.map((n) => n.label);
const links = (text: string) => read(text).graph.edges.map((e) => `${e.from}>${e.to}`);

describe('what wraps the text', () => {
  it.each([
    ['a README fence', '```mermaid\nflowchart TD\nA-->B\n```\n\nMore prose --> here'],
    ['an Azure DevOps fence', '::: mermaid\nflowchart TD\nA-->B\n:::'],
    [
      'a directive over several lines',
      '%%{init: {\n  "theme": "dark",\n  flowchart: {}\n}}%%\nflowchart TD\nA-->B',
    ],
    ['front matter', '---\ntitle: T\nconfig:\n  theme: dark\n---\nflowchart TD\nA-->B'],
    ['the elk header', 'flowchart-elk TD\nA-->B'],
    ['an older direction arrow', 'graph >\nA-->B'],
  ])('reads past %s with nothing said and no stray box', (_, text) => {
    const r = read(text);
    expect(r.graph.nodes.map((n) => n.id)).toEqual(['A', 'B']);
    expect(r.unread).toBeUndefined();
    expect(startsWithMermaidHeader(text)).toBe(true);
  });

  it('keeps an unclosed fence, directive or front matter from swallowing the diagram', () => {
    expect(links('```mermaid\nflowchart TD\nA-->B')).toEqual(['A>B']);
    expect(links('flowchart TD\nA-->B\n%%{init: broken')).toEqual(['A>B']);
    expect(labels('flowchart TD\nA["%%{x}%%"] --> B')).toEqual(['%%{x}%%', 'B']);
  });

  it('knows a sequence diagram behind a directive, a comment or a fence', () => {
    for (const before of ['%%{init: {"theme":"dark"}}%%\n', '%% notes\n\n', '```mermaid\n']) {
      expect(isSequenceDiagram(`${before}sequenceDiagram\nA->>B: hi`)).toBe(true);
      expect(read(`${before}sequenceDiagram\nA->>B: hi`).graph.sequence?.items).toHaveLength(1);
    }
    expect(isSequenceDiagram('')).toBe(false);
    expect(isSequenceDiagram('%% only')).toBe(false);
  });
});

describe('statements over several lines', () => {
  it('reads a quoted label and an attribute body that run on', () => {
    expect(
      labels('flowchart LR\n  a["`Line1\n    Line 2\n    Line 3`"]\n  b["x\r\n y"]\n  a --> b'),
    ).toEqual(['Line1\nLine 2\nLine 3', 'x\ny']);
    const at = read('flowchart TD\nA@{\n  shape: cyl\n  label: "Store } one"\n}\nA --> B');
    expect(at.graph.nodes[0]).toMatchObject({ label: 'Store } one', shape: 'cylinder' });
  });

  it('gives up on a stray quote or brace rather than swallowing what follows', () => {
    expect(links('flowchart TD\nA["broken\nB["fine"] --> C')).toEqual(['B>C']);
    expect(links('flowchart TD\nA["broken\nB --> C')).toEqual(['B>C']);
    expect(links(`flowchart TD\nA@{ shape: cyl\n${'B --> C\n'.repeat(60)}`)).toHaveLength(60);
    expect(links('flowchart TD\nA["never\nB --> C\nC --> D %% " ends')).toEqual(['B>C', 'C>D']);
  });

  it('keeps the semicolon of an entity code in text with no brackets', () => {
    const r = read('stateDiagram-v2\nA --> B : say #quot;hi#quot;\nB --> C');
    expect(r.graph.edges.map((e) => e.label)).toEqual(['say "hi"', undefined]);
    expect(links('graph TD\nstyle A fill:#f9f;A-->B;')).toEqual(['A>B']);
  });
});

describe('labels', () => {
  it("drops the looks Mermaid draws and keeps the label's words", () => {
    expect(
      labels(
        'graph TD\nA["<b>Bold</b><br/><small>x</small>"]\nB["fa:fa-car Car"]\nC["fa:fa-credit-card"]\nD["one\\ntwo"]\nE["<p>a</p><p>b</p>"]',
      ),
    ).toEqual(['Bold\nx', 'Car', 'credit card', 'one\ntwo', 'a\nb']);
    // A tag the label never closes is a word of it.
    expect(labels('graph TD\nA["List<b> of x"]')).toEqual(['List<b> of x']);
  });

  it('decodes HTML entities once', () => {
    expect(labels('graph TD\nA["a &lt; b &#39;q&#39; &amp;lt; &nope;"]')).toEqual([
      "a < b 'q' &lt; &nope;",
    ]);
  });

  it('takes a quoted edge label holding a bar', () => {
    expect(read('graph TD\nA -->|"a | b"| B').graph.edges[0]).toMatchObject({ label: 'a | b' });
  });

  it('exports every one of them so it reads back as typed', () => {
    const typed = ['<b>x</b>', 'C:\\new', 'fa:fa-car', '&lt;', 'a\nb', '</p>'];
    const elements = typed.map((label, i) => ({
      id: `e${i}`,
      type: 'shape',
      shape: 'square',
      x: i * 200,
      y: 0,
      width: 100,
      height: 60,
      label,
    })) as unknown as Element[];
    const back = parseMermaid(mermaidFromTab({ elements }));
    expect(back.ok && back.graph.nodes.map((n) => n.label)).toEqual(typed);
  });
});

describe('ids and keywords', () => {
  it('reads ids with dots, slashes and a keyword before a hyphen', () => {
    expect(
      links('graph LR\nsrc/app.ts --> svc.api\nclick-me --> style-guide\nclass-a -.-> direction-b'),
    ).toEqual(['src/app.ts>svc.api', 'click-me>style-guide', 'class-a>direction-b']);
    expect(links('stateDiagram-v2\nOrder.Placed --> Order.Paid')).toEqual([
      'Order.Placed>Order.Paid',
    ]);
    const linked = read('graph TD\nmy-node --> B\nclick my-node "https://example.com"');
    expect(linked.graph.nodes[0]!.link).toBe('https://example.com');
  });

  it('frames a subgraph written with no title', () => {
    const r = read('graph TD\nsubgraph\nA-->B\nend\nsubgraph\nC\nend\nC-->A');
    expect(r.graph.nodes.map((n) => n.id)).toEqual(['A', 'B', 'C']);
    expect(r.graph.groups!.map((g) => [g.label, g.members])).toEqual([
      ['', ['A', 'B']],
      ['', ['C']],
    ]);
  });
});

describe('state and ER diagrams', () => {
  it('reads past a floating note, keeps every description line and takes [[fork]]', () => {
    const r = read(
      'stateDiagram-v2\nA --> B\nnote "floating" as N1\nB --> C\nA: one\nA: two\nstate F [[fork]]\nC --> F',
    );
    expect(r.graph.edges).toHaveLength(3);
    expect(r.graph.nodes.find((n) => n.id === 'A')!.label).toBe('one\ntwo');
    expect(r.graph.nodes.find((n) => n.id === 'F')!.shape).toBe('square');
  });

  it('reads names in any script, typed arguments and no accessibility block as an entity', () => {
    const r = read(
      'erDiagram\naccDescr {\n every table\n}\nCAFÉ ||--o{ PEDIDO : tiene\nPEDIDO {\n string año PK\n decimal(10,2) precio\n}',
    );
    expect(r.graph.nodes.map((n) => n.id)).toEqual(['CAFÉ', 'PEDIDO']);
    expect(r.graph.nodes[1]!.fields).toEqual([
      { name: 'año', type: 'string', key: 'pk' },
      { name: 'precio', type: 'decimal(10,2)' },
    ]);
  });
});

describe('sequence diagrams', () => {
  it('reads names with spaces and a participant created part way', () => {
    const r = parseSequenceDiagram(
      'sequenceDiagram\nparticipant Web App\nactor J@{ "type": "x" } as Jo\nWeb App->>+Order API: go\nactivate Web App\ncreate participant C as Card\nOrder API->>C: pay',
    );
    expect(r.ok && r.diagram.participants).toEqual([
      { id: 'Web App', label: 'Web App' },
      { id: 'J', label: 'Jo', actor: true },
      { id: 'Order API', label: 'Order API' },
      { id: 'C', label: 'Card' },
    ]);
  });
});

it('exports a frame inside a frame as a nested subgraph, so the outer one survives a round trip', () => {
  const box = (id: string, shape: string, x: number, size: number) => ({
    id,
    type: 'shape',
    shape,
    x,
    y: x,
    width: size,
    height: size,
    label: id,
  });
  const text = mermaidFromTab({
    elements: [
      box('outer', 'frame', 0, 400),
      box('inner', 'frame', 50, 200),
      box('n', 'square', 100, 60),
    ] as unknown as Element[],
  });
  const back = parseMermaid(text);
  expect(back.ok && back.graph.clusters!.map((c) => [c.label, c.members])).toEqual([
    ['outer', ['s2']],
    ['inner', ['n1']],
  ]);
});
