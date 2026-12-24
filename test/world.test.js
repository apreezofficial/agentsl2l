import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '../src/rng.js';
import { World } from '../src/world.js';

test('the same seed gives the same random numbers', () => {
  const [a, b] = [createRng('x'), createRng('x')];
  assert.deepEqual([a.next(), a.next()], [b.next(), b.next()]);
  assert.notEqual(createRng('x').next(), createRng('y').next());
});

test('weighted never picks something with no weight', () => {
  const rng = createRng('w');
  for (let i = 0; i < 200; i++) assert.equal(rng.weighted(['no', 'yes'], (x) => (x === 'yes' ? 1 : 0)), 'yes');
  assert.equal(rng.weighted(['no'], () => 0), undefined);
});

test('two agents share one relationship, whichever way round you ask', () => {
  const world = new World();
  const [a, b] = world.agents.values();
  assert.equal(world.relationship(a, b), world.relationship(b, a));
});

test('an answer that was not offered is rejected', async () => {
  const brain = { decide: async () => ({ choice: 'elope', say: '' }) };
  const world = new World({ brain });
  const [agent] = world.agents.values();
  await assert.rejects(world.ask(agent, 'test', '', [{ id: 'stay' }]), /not an option/);
});

test('a day of work pays', async () => {
  const world = new World();
  const [agent] = world.agents.values();
  const before = agent.coins;
  await world.tick();
  assert.ok(agent.coins > before);
});
