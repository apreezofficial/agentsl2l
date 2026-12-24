import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { openStore } from '../src/store.js';
import { SYSTEMS } from '../src/systems/index.js';
import { population } from '../src/systems/population.js';
import { World } from '../src/world.js';

const systems = [...SYSTEMS, population];
const live = async (world, days) => {
  for (let i = 0; i < days; i++) await world.tick();
  return world;
};
const VISITOR = { name: 'Zed', job: 'poet', loves: ['tea', 'jazz', 'naps'], traits: { warmth: 0.5, romance: 0.5, patience: 0.5, nerve: 0.5 }, guest: true };
async function folder(t) {
  const path = await mkdtemp(join(tmpdir(), 'town-'));
  t.after(() => rm(path, { recursive: true }));
  return path;
}

test('a saved town carries on exactly where it stopped', async (t) => {
  const store = await openStore(await folder(t));
  assert.equal(await store.load(), undefined);
  const world = await live(new World({ seed: 'save', systems }), 70);
  store.save(world);
  const copy = World.from(await store.load(), { systems });
  await Promise.all([live(world, 60), live(copy, 60)]);
  assert.deepEqual(JSON.parse(JSON.stringify(copy)), JSON.parse(JSON.stringify(world)));
});

test('a damaged save is kept aside, never overwritten', async (t) => {
  const path = await folder(t);
  const store = await openStore(path);
  await writeFile(store.file, '{"version":1,"see');
  assert.equal(await store.load(), undefined);
  assert.ok((await readdir(path)).some((name) => name.includes('.broken-')));
});

test('a town can go on for years without running out of love or room', async () => {
  const world = await live(new World({ seed: 'years', systems }), 1500);
  assert.ok(world.agents.size < 60, `${world.agents.size} agents`);
  assert.ok(world.events.length <= 3300);
  const recent = new Set(world.events.filter((event) => event.day > 1400).map((event) => event.type));
  for (const type of ['arrived', 'talking', 'dating', 'married', 'moved_away']) assert.ok(recent.has(type), type);
  assert.ok(!world.weddings.some((w) => w.status === 'booked' && w.date < world.day), 'nobody is left at the altar');
});

test('visitors stay, and meet someone on the day they arrive', async () => {
  const world = await live(new World({ seed: 'zed', systems }), 5);
  let joined = false;
  world.beat = async () => {
    if (!joined) world.join(VISITOR);
    joined = true;
  };
  await world.tick();
  assert.ok(world.events.some((event) => event.type === 'met' && event.who.includes('zed') && event.day === 6));
  await live(world, 400);
  assert.ok(world.agents.has('zed'));
  assert.throws(() => world.join(VISITOR), /already/);
});

test('an agent can leave on any day, and be forgotten', async () => {
  for (let day = 1; day <= 60; day++) {
    const world = await live(new World({ seed: 'leave', systems }), day);
    const busiest = [...world.agents.values()].find((agent) => world.isNeededAtAWedding(agent)) ?? world.agents.get('echo');
    if (!busiest) continue;
    world.leave(busiest, { erase: true });
    assert.ok(!JSON.stringify(world).includes(`"${busiest.id}"`), `day ${day}: ${busiest.id} is still mentioned`);
    await live(world, 15);
  }
});
