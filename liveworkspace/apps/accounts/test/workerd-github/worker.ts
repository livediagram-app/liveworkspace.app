// A Worker for github.workerd.test.ts: who a GitHub token is (githubUserInfo), read as the accounts Worker reads it.
// Only the address changes: a request for GitHub's API goes to the test's own server (STUB), through the runtime's own
// fetch with the code's own options, so whatever workerd refuses in them it refuses here.
import { githubUserInfo } from '../../src/github-sign-in.ts';

const API = 'https://api.github.com';
const send = globalThis.fetch.bind(globalThis);

export default {
  async fetch(_request: Request, env: { STUB: string }): Promise<Response> {
    globalThis.fetch = ((input: string, init?: RequestInit) =>
      send(input.replace(API, env.STUB), init)) as typeof fetch;
    return Response.json({ info: await githubUserInfo({ accessToken: 'gh-access' }) });
  },
};
