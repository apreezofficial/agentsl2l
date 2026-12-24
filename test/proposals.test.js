import assert from 'node:assert/strict';
import { test } from 'node:test';
import { World } from '../src/world.js';

const says = (...wanted) => ({
  decide: async ({ options }) => ({ choice: options.find((o) => wanted.includes(o.id))?.id ?? options[0].id, say: 'x' }),
});

async function live(world, days) {
  for (let i = 0; i < days; i++) await world.tick();
  return world;
}

test('happy couples get engaged', async () => {
  const world = await live(new World({ seed: 'ring' }), 120);
  assert.ok(world.events.some((event) => event.type === 'engaged'));
});

test('nobody is engaged without saying yes', async () => {
  const world = await live(new World({ seed: 'ring', brain: says('ask', 'yes', 'propose', 'not_yet') }), 100);
  const engaged = world.events.filter((event) => event.type === 'engaged').length;
  assert.equal(world.relationships.filter((r) => ['engaged', 'married'].includes(r.stage)).length, engaged);
  assert.ok(engaged > 0);

  const reluctant = await live(new World({ seed: 'ring', brain: {
    decide: async ({ kind, options }) => ({ choice: kind === 'answer_proposal' ? 'not_yet' : options[0].id, say: 'x' }),
  } }), 100);
  assert.ok(reluctant.events.some((event) => event.type === 'not_yet'));
  assert.ok(!reluctant.events.some((event) => event.type === 'engaged'));
});
