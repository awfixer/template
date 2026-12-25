/**
 * Data-store seam contract (src/server/db.ts). The in-memory demo map is the
 * reference behavior every future adapter (bun:sqlite, D1) must match.
 */
import { afterEach, describe, expect, it } from 'bun:test';

import { findUser, listUsers, updateUser } from './db';

afterEach(() => {
  updateUser('3', {
    name: 'Margaret Hamilton',
    title: 'Took Apollo to the moon',
  });
});

describe('user store', () => {
  it('lists every seeded user as fresh objects with string ids', () => {
    const users = listUsers();
    expect(users.map((u) => u.id)).toEqual(['1', '2', '3']);
    expect(users.map((u) => u.name)).toEqual([
      'Ada Lovelace',
      'Grace Hopper',
      'Margaret Hamilton',
    ]);
    // The list is a copy: mutating it must not rewrite the store.
    users[0].name = 'mutated';
    users.pop();
    expect(listUsers()).toHaveLength(3);
    expect(findUser('1')?.name).toBe('Ada Lovelace');
  });

  it('finds by id and returns undefined for unknown ids', () => {
    expect(findUser('2')).toMatchObject({ name: 'Grace Hopper' });
    expect(findUser('nope')).toBeUndefined();
  });

  it('updates existing users partially and ignores unknown ids', () => {
    updateUser('3', { title: 'Apollo guidance' });
    expect(findUser('3')).toEqual({
      name: 'Margaret Hamilton',
      title: 'Apollo guidance',
    });
    updateUser('missing', { name: 'nobody' });
    expect(findUser('missing')).toBeUndefined();
    expect(listUsers()).toHaveLength(3);
  });
});
