/**
 * The API route contract: the exported handler is called directly with a
 * web Request (no network, no server) and must answer JSON with the same
 * user shape the UI reads. The browser audit only smoke-checks this route;
 * this pins the shape and content type.
 */
import { describe, expect, it } from 'bun:test';

import { GET } from './users';

describe('GET /api/users', () => {
  it('returns a JSON array of users with id, name, and title', async () => {
    const response = (await GET({
      request: new Request('http://localhost/api/users'),
    })) as Response;

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    const body = (await response.json()) as unknown;
    expect(Array.isArray(body)).toBe(true);
    const users = body as Array<Record<string, unknown>>;
    expect(users.length).toBe(3);
    for (const user of users) {
      expect(typeof user.id).toBe('string');
      expect(typeof user.name).toBe('string');
      expect(typeof user.title).toBe('string');
    }
    expect(users.map((user) => user.id)).toEqual(['1', '2', '3']);
  });

  it('returns fresh, independent JSON (mutating one response does not affect the source)', async () => {
    const request = () => new Request('http://localhost/api/users');
    const first = (
      (await await GET({ request: request() })) as Response
    ).json();
    (await first) as Array<Record<string, unknown>>;
    const body = (await first) as Array<Record<string, unknown>>;
    body[0].name = 'mutated';

    const second = (await (
      await (GET({ request: request() }) as Response)
    ).json()) as Array<Record<string, unknown>>;
    expect(second[0].name).not.toBe('mutated');
  });
});
