import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COMMITTED } from '../src/hearts.js';
import { World } from '../src/world.js';

const live = async (world, days) => {
  for (let i = 0; i < days; i++) await world.tick();
  return world;
};

test('agents meet and start dating on their own', async () => {
  const world = await live(new World({ seed: 'moonlight' }), 90);
  const types = new Set(world.events.map((event) => event.type));
  for (const type of ['met', 'asked_out', 'dating', 'date']) assert.ok(types.has(type), `expected a ${type} event`);
});

test('the same seed tells the same story', async () => {
  const [a, b] = await Promise.all([live(new World({ seed: 's' }), 40), live(new World({ seed: 's' }), 40)]);
  assert.deepEqual(a.events, b.events);
});

test('nobody is ever in two relationships at once', async () => {
  for (const seed of ['a', 'b', 'c', 'd']) {
    const world = new World({ seed });
    for (let day = 0; day < 90; day++) {
      await world.tick();
      const taken = world.relationships.filter((r) => COMMITTED.includes(r.stage)).flatMap((r) => r.ids);
      assert.equal(new Set(taken).size, taken.length);
    }
  }
});

test('no means no, and the asker backs off for a week', async () => {
  const brain = {
    decide: async ({ options }) => ({ choice: options.find((o) => ['ask', 'no'].includes(o.id))?.id ?? options[0].id, say: '' }),
  };
  const world = await live(new World({ seed: 'no', brain }), 90);
  assert.ok(!world.events.some((event) => event.type === 'dating'));
  const lastNo = new Map();
  for (const event of world.events.filter((e) => e.type === 'turned_down')) {
    const pair = [...event.who].sort().join('+');
    if (lastNo.has(pair)) assert.ok(event.day - lastNo.get(pair) >= 7);
    lastNo.set(pair, event.day);
  }
  assert.ok(lastNo.size > 0);
});

test('only agents who have met have a relationship', async () => {
  const world = await live(new World({ seed: 'a' }), 1);
  assert.equal(world.relationships.length, world.events.filter((event) => event.type === 'met').length);
});
