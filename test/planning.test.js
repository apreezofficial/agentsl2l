import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cheapest, TOPICS } from '../src/catalogue.js';
import { payFor } from '../src/systems/planning.js';
import { World } from '../src/world.js';

async function townWithWeddings(seed) {
  const world = new World({ seed });
  for (let i = 0; i < 120; i++) await world.tick();
  return world;
}

test('couples plan complete weddings within their budget', async () => {
  for (const seed of ['a', 'b', 'c']) {
    const world = await townWithWeddings(seed);
    const booked = world.weddings.filter((w) => w.status !== 'planning');
    assert.ok(booked.length > 0);
    for (const wedding of booked) {
      assert.deepEqual(Object.keys(wedding.plan), TOPICS.map((topic) => topic.id));
      assert.ok(wedding.spent <= wedding.budget, `spent ${wedding.spent} of ${wedding.budget}`);
      assert.ok(!wedding.couple.includes(wedding.officiant));
      assert.ok(!wedding.guests.includes(wedding.officiant));
    }
  }
});

test('no two weddings share a day', async () => {
  for (const seed of ['a', 'b', 'c', 'd', 'e']) {
    const dates = (await townWithWeddings(seed)).weddings.map((w) => w.date).filter(Boolean);
    assert.equal(new Set(dates).size, dates.length);
  }
});

test('even a broke couple can afford the cheapest wedding', () => {
  const startingCoins = 50;
  const total = TOPICS.reduce((sum, topic) => sum + cheapest(topic), 0);
  assert.ok(total <= startingCoins, `the cheapest wedding costs ${total}`);
});

test('the couple pays for the wedding, and nobody goes into debt', () => {
  const [even1, even2] = [{ coins: 100 }, { coins: 100 }];
  payFor({ spent: 81 }, even1, even2);
  assert.equal(even1.coins + even2.coins, 119);

  const [broke, rich] = [{ coins: 10 }, { coins: 400 }];
  payFor({ spent: 200 }, broke, rich);
  assert.deepEqual([broke.coins, rich.coins], [0, 210]);
});
