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
  for (const type of ['met', 'talking', 'asked_out', 'dating', 'date']) assert.ok(types.has(type), `expected a ${type} event`);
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

test('nobody is asked out before they have talked', async () => {
  const world = await live(new World({ seed: 'talk' }), 120);
  const talked = new Set();
  for (const event of world.events) {
    const pair = [...event.who].sort().join('+');
    if (event.type === 'talking') talked.add(pair);
    if (event.type === 'asked_out') assert.ok(talked.has(pair), event.text);
  }
  const couple = world.relationships.find((r) => r.stage === 'married');
  assert.deepEqual(new Set(couple.messages.map((message) => message.from)), new Set(couple.ids));
});

test('talking to two is allowed, but dating ends the other chats', async () => {
  for (const seed of ['a', 'b', 'c', 'd']) {
    const world = new World({ seed });
    for (let day = 0; day < 90; day++) {
      await world.tick();
      for (const agent of world.agents.values()) {
        const mine = world.relationships.filter((r) => r.ids.includes(agent.id));
        const talking = mine.filter((r) => r.stage === 'talking').length;
        assert.ok(talking <= 2);
        if (mine.some((r) => COMMITTED.includes(r.stage))) assert.equal(talking, 0);
      }
    }
  }
});

test('being left on read ends the talking stage', async () => {
  const brain = { decide: async ({ options }) => ({ choice: options.find((o) => ['text', 'ghost'].includes(o.id))?.id ?? options[0].id, say: 'hi' }) };
  const world = await live(new World({ seed: 'ghost', brain }), 60);
  assert.ok(world.events.some((event) => event.type === 'ghosted'));
  assert.ok(!world.relationships.some((r) => r.stage === 'talking'));
});

test('an agent opens with its own line once per person', async () => {
  const world = new World({ seed: 'line' });
  for (const agent of world.agents.values()) agent.line = `signature of ${agent.name}`;
  const sent = [];
  world.subscribe(({ ids, text }) => sent.push(`${ids} ${text}`), 'texts');
  await live(world, 90);
  const signatures = sent.filter((text) => text.includes('signature'));
  assert.ok(signatures.length > 0);
  assert.equal(new Set(signatures).size, signatures.length);
});
