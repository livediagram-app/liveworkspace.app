// What an assistant and a script can do in livepeople (livepeople/docs/specs/015-api/mcp.md).
export * from './catalogue';
export * from './guides';
export type { Answer, Op, OpContext } from './op';
export {
  AGENT_PRODUCT,
  apiRefusalOf,
  listPeople,
  ownRefusalOf,
  readPerson,
  resolvePerson,
} from './product';
export * from './skill';
export { SERVER_INSTRUCTIONS, TOOLS, type Tool } from './tools';
