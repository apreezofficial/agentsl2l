import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openPostgresStore } from '../src/store-postgres.js';
import { World } from '../src/world.js';

test('a town saved in the database comes back', async () => {
  let row;
  const pool = { query: async (sql, values) => {
    if (sql.startsWith('INSERT')) row = values[0];
    return { rows: sql.startsWith('SELECT') && row ? [{ data: row }] : [] };
  } };
  const store = await openPostgresStore('', { pool });
  assert.equal(await store.load(), undefined);
  const world = new World({ seed: 'db' });
  await world.tick();
  await store.save(world);
  assert.equal(World.from(await store.load()).day, 1);
});
