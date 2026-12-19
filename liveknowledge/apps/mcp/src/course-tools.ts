// The course tools (docs/specs/030-knowledgebase/courses.md "Agents build, people answer"; Work Tracker 1872):
// list_courses lists the knowledgebase's courses, assign_course sets who one is for (Everyone in the Team, The Whole
// Organisation, or Chosen People by name or id). The api holds the rules (who may pick each audience, at most 200
// people); a course or a person the call can't name is answered in words, with who can be named.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { mcpAssignCourse, mcpListCourses } from '@liveknowledge/agent-verbs/mcp';
import type { Env } from '@liveworkspace/mcp-kit/env';
import {
  CourseAssignStopped,
  assignCourse,
  courseRowOf,
  listCourses,
} from '@liveknowledge/agent-verbs';
import { knowledgeApi } from './knowledge-client';
import { registerTool } from './tool-annotations';
import { errorResult, textResult } from './tool-helpers';

export function registerCourseTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpListCourses, async (args, extra) => {
    const api = await knowledgeApi(server, env, extra);
    const courses = (await listCourses(api, args.documentId)).courses.map(courseRowOf);
    return textResult({
      count: courses.length,
      courses,
      next:
        courses.length === 0
          ? 'No courses yet: a person makes one in the Courses view.'
          : 'assign_course sets who a course is for: everyone, organisation, or people by name.',
    });
  });

  registerTool(server, env, mcpAssignCourse, async (args, extra) => {
    const api = await knowledgeApi(server, env, extra);
    try {
      const done = await assignCourse(api, args.documentId, args.course, args);
      return textResult({
        ...done,
        next: 'list_courses shows how many each course is for, have started and have passed.',
      });
    } catch (error) {
      if (!(error instanceof CourseAssignStopped)) throw error;
      return errorResult(`${error.message} No change was made.`);
    }
  });
}
