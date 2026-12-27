import { describe, expect, it } from 'vitest';
import { readPlantUml } from './plantuml';

// PlantUML as people write it (docs/specs/020-import-export/plantuml-import.md): every case here once lost a line, a
// row or the diagram's kind.

const uml = (body: string) => {
  const r = readPlantUml(`@startuml\n${body}\n@enduml`);
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe('class', () => {
  it("splits a member at its own type, never at a parameter's", () => {
    const r = uml(
      'class A {\n +login(user: string, pass: string): bool\n +{static} make() : A\n run() {abstract}\n cb : (x: int) => void\n}',
    );
    expect(r.graph.nodes[0]!.fields).toEqual([
      { name: '+login(user: string, pass: string)', type: 'bool' },
      { name: '+make()', type: 'A' },
      { name: 'run()' },
      { name: 'cb', type: '(x: int) => void' },
    ]);
  });

  it('keeps a link that names members or carries a style', () => {
    const r = uml('class A\nclass B\nA::id --> B::id\nA --> B #red;line.dashed : uses');
    expect(r.graph.nodes.map((n) => n.fields)).toEqual([[], []]);
    expect(r.graph.edges).toEqual([
      { from: 'A', to: 'B' },
      { from: 'A', to: 'B', label: 'uses' },
    ]);
    expect(r.skipped).toEqual([]);
  });

  it('pins a floating note to the class its link names', () => {
    const r = uml(
      'class A\nnote "hello" as N\nN .. A\nnote as N2\n two\n lines\nend note\nA .. N2\nnote "loose" as L',
    );
    expect(r.graph.nodes).toHaveLength(1);
    expect(r.graph.nodes[0]!.note).toBe('hello\ntwo\nlines');
    expect(r.skipped).toEqual(['note "loose" as L']);
  });
});

describe('entity relationship diagrams', () => {
  it('draws the entities as tables and the links with ER ends', () => {
    const r = uml(
      'entity User {\n *id : int <<PK>>\n --\n org : int <<FK>>\n}\nentity "Order Line" as OL {\n * id\n}\nUser ||--o{ OL : has\nUser }|..|| OL\nUser |o-- OL',
    );
    expect(r.kind).toBe('class');
    expect(r.graph.nodes).toEqual([
      {
        id: 'User',
        label: 'User',
        fields: [
          { name: 'id', type: 'int', key: 'pk' },
          { name: 'org', type: 'int', key: 'fk' },
        ],
      },
      { id: 'OL', label: 'Order Line', fields: [{ name: 'id' }] },
    ]);
    expect(r.graph.edges).toEqual([
      {
        from: 'User',
        to: 'OL',
        label: 'has',
        ends: 'both',
        er: { from: 'one', to: 'zero-or-many' },
      },
      {
        from: 'User',
        to: 'OL',
        line: 'dashed',
        ends: 'both',
        er: { from: 'one-or-many', to: 'one' },
      },
      { from: 'User', to: 'OL', ends: 'both', er: { from: 'zero-or-one', to: 'one' } },
    ]);
  });

  it('settles on crow’s feet alone, and never on a label’s own bars', () => {
    expect(uml('A ||--o{ B').kind).toBe('class');
    expect(uml('A --o{ B').kind).toBe('class');
    expect(uml('A -> B: a||--b').kind).toBe('sequence');
    expect(uml('A -> B').kind).toBe('sequence');
  });
});

describe('component', () => {
  it('reads a use case diagram whose links end at a short form', () => {
    const r = uml('actor User\nUser --> (Log in)\nUser -> (Log out) : leaves >');
    expect(r.kind).toBe('component');
    expect(r.graph.edges).toEqual([
      { from: 'User', to: 'Log in' },
      { from: 'User', to: 'Log out', label: 'leaves' },
    ]);
    expect(uml('"Paid order" --> [*]').kind).toBe('component');
  });

  it('keeps the brackets of <<include>>', () => {
    const labels = uml(
      '(a) .> (b) : <<include>>\n(a) .> (b) : <<extend>> >\n(a) --> (b) : < read\n(a) --> (b) : x < y',
    ).graph.edges.map((e) => e.label);
    expect(labels).toEqual(['<<include>>', '<<extend>>', 'read', 'x < y']);
  });

  it('reads a colon in a quoted name or a style as no text of its own', () => {
    const r = uml(
      'node "db: 5432" as D\ncomponent A #back:red;line:blue\n[X] as x #line:red\ncomponent [Y: z] as y : more\nA -->> D #green : green',
    );
    expect(r.graph.nodes.map((n) => [n.id, n.label])).toEqual([
      ['D', 'db: 5432'],
      ['A', 'A'],
      ['x', 'X'],
      ['y', 'Y: z\nmore'],
    ]);
    expect(r.graph.edges).toEqual([{ from: 'A', to: 'D', label: 'green' }]);
    expect(r.skipped).toEqual([]);
  });

  it('draws every state a stadium and a fork a bar', () => {
    const r = uml('[*] --> S\nS --> F\nstate F <<fork>>\nF --> T\nstate "Idle: waiting" as T');
    expect(r.graph.nodes.map((n) => [n.id, n.shape])).toEqual([
      ['__start__', 'circle'],
      ['S', 'stadium'],
      ['F', 'bar'],
      ['T', 'stadium'],
    ]);
    const right = uml('left to right direction\n[*] --> F\nstate F <<fork>>');
    expect(right.graph.nodes.at(-1)!.shape).toBe('bar-upright');
  });

  it('pins a floating note, and reports a C4 macro rather than drawing its arguments', () => {
    const r = uml('[A]\nnote "hi" as N\n[A] .. N\nPerson(p, "User")');
    expect(r.graph.nodes).toEqual([{ id: 'A', label: 'A', shape: 'square', note: 'hi' }]);
    expect(r.skipped).toEqual(['Person(p, "User")']);
  });
});

describe('activity and sequence', () => {
  it("drops an action's stereotype", () => {
    expect(uml('start\n:Save; <<procedure>>\n:Next;').graph.nodes.map((n) => n.label)).toEqual([
      '',
      'Save',
      'Next',
    ]);
  });

  it('reads styled fragments and bars, a slanted message and a level one', () => {
    const r = uml(
      'A -> Bob ++ #gold : hi\nreturn yes\nalt#Gold #LightBlue Found\nA ->(10) Bob : slow\nelse #pink Lost\n& A -> Bob : level\nend\nA -> Bob : <b>bold</b> <color:red>red **x**, 2 ** 3',
    );
    expect(r.skipped).toEqual([]);
    expect(r.graph.sequence!.items.map((i) => ('label' in i ? i.label : i.kind))).toEqual([
      'hi',
      'yes',
      'Found',
      'slow',
      'Lost',
      'level',
      'end',
      'bold red x, 2 ** 3',
    ]);
  });

  it('opens a sequence with a message from outside', () => {
    expect(uml('[-> A : in\nA -> B : on').kind).toBe('sequence');
  });
});
