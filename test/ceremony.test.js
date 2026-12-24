import assert from 'node:assert/strict';
import { test } from 'node:test';
import { certificate } from '../src/certificate.js';
import { World } from '../src/world.js';

const first = (overrides) => ({
  decide: async ({ kind, options }) => ({ choice: overrides[kind] ?? options[0].id, say: `my ${kind}` }),
});

async function live(world, days) {
  for (let i = 0; i < days; i++) await world.tick();
  return world;
}

test('couples get married, and both of them said I do', async () => {
  const world = await live(new World({ seed: 'aisle' }), 150);
  const married = world.weddings.filter((w) => w.status === 'married');
  assert.ok(married.length > 0);
  for (const wedding of married) {
    const vows = world.events.filter((e) => e.type === 'i_do' && e.day === wedding.date).map((e) => e.who[0]);
    assert.deepEqual(vows.sort(), [...wedding.couple].sort());
    assert.equal(wedding.relationship.stage, 'married');
    const [a, b] = wedding.couple.map((id) => world.agents.get(id).name);
    const [vowA, vowB] = wedding.couple.map((id) => wedding.vows[id]);
    assert.notEqual(vowA.replace(b, ''), vowB.replace(a, ''));
    assert.match(certificate(world, wedding), /Certificate of marriage/);
  }
});

test('a runaway calls the wedding off, and nobody is married', async () => {
  const world = await live(new World({ seed: 'aisle', brain: first({ i_do: 'run' }) }), 100);
  assert.ok(world.weddings.some((w) => w.status === 'called_off'));
  assert.ok(!world.weddings.some((w) => w.status === 'married'));
  assert.ok(!world.relationships.some((r) => r.stage === 'married'));
});

test('gifts move coins around without making any', async () => {
  const world = new World({ seed: 'aisle' });
  const total = () => [...world.agents.values()].reduce((sum, agent) => sum + agent.coins, 0);
  for (let i = 0; i < 150; i++) {
    const [before, seen] = [total(), world.events.length];
    await world.tick();
    const today = world.events.slice(seen);
    const spent = world.weddings.filter((w) => today.some((e) => e.type === 'rsvps' && e.who[0] === w.couple[0] && w.couple.includes(e.who[1])) && w.status === 'booked').reduce((sum, w) => sum + w.spent, 0);
    assert.equal(total(), before + world.agents.size * 5 - spent);
  }
});
