// Where a live or structured element stands, in one attribute (docs/specs/024-agents/blueprints/
// project-views.md "State attributes", VW22).
import { sessionButtonPlan, type Element, type SessionButtonConfig } from '@liveplanner/project';
import { arrayField, flagField, stringField } from './fields';
import { attrValue } from './text';
import { countAttribute, shapeKindOf, type ViewAttribute } from './view-attribute';

const countOf = (el: Element, field: string) => arrayField(el, field).length;

// What pressing a session button starts: its tool and the setting it starts with.
function sessionState(el: Element): ViewAttribute {
  const plan = sessionButtonPlan(Reflect.get(el, 'session') as SessionButtonConfig | undefined);
  const setting =
    plan.tool === 'timer' ? `:${plan.minutes}m` : plan.tool === 'vote' ? `:${plan.dots}` : '';
  return countAttribute('session', `${plan.tool}${setting}`);
}

function textState(
  key: string,
  text: string | null,
  print: (text: string) => string,
): ViewAttribute[] {
  return text === null ? [] : [{ key, value: text, text: `${key}=${print(text)}` }];
}

export function stateAttributeOf(el: Element): ViewAttribute[] {
  switch (shapeKindOf(el)) {
    case 'session-button':
      return [sessionState(el)];
    case 'picker':
      return [
        ...textState('picked', stringField(el, 'pickerResult'), attrValue),
        // Remove Once Drawn (docs/specs/012-collaboration/picker.md): how many have had their turn.
        ...(flagField(el, 'pickerRemoveDrawn')
          ? [countAttribute('drawn', countOf(el, 'pickerDrawn'))]
          : []),
      ];
    default:
      return [];
  }
}
