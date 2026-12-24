import assert from 'node:assert/strict';
import { test } from 'node:test';
import { World } from '../src/world.js';

test('married couples keep dating, stay together and celebrate', async () => {
  const world = new World({ seed: 'forever' });
  for (let i = 0; i < 200; i++) await world.tick();
  const first = world.weddings.find((wedding) => wedding.status === 'married');
  const later = world.events.filter((e) => e.day > first.date && first.couple.every((id) => e.who.includes(id)));
  assert.ok(later.some((e) => e.type === 'date'));
  assert.deepEqual(
    later.filter((e) => e.type === 'anniversary').map((e) => e.day - first.date),
    Array.from({ length: Math.floor((200 - first.date) / 30) }, (_, i) => (i + 1) * 30),
  );
  assert.equal(first.relationship.stage, 'married');
});
