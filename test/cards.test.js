import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCards } from '../src/cards.js';
import { serve } from '../src/server.js';
import { World } from '../src/world.js';

test('every shared link has a title, a description and a real picture', async (t) => {
  const world = new World({ seed: 'share' });
  world.join({ name: 'Zed', job: 'bug "hunter" <b>', loves: ['tea', 'jazz', 'naps'], traits: { warmth: 1, romance: 1, patience: 1, nerve: 1 } });
  for (let day = 0; day < 50; day++) await world.tick();
  const site = await serve(world, 0, { cards: createCards() });
  t.after(() => site.close());

  for (const path of ['/', '/join', '/a/zed', '/a/echo']) {
    const html = await (await fetch(site.url + path)).text();
    const tag = (name) => html.match(new RegExp(`(?:property|name)="${name}" content="([^"]*)"`))?.[1];
    for (const name of ['og:title', 'og:description', 'og:url', 'twitter:card']) assert.ok(tag(name), `${path} has ${name}`);
    assert.ok(!html.includes('<b>'), 'text from visitors is escaped');

    const image = await fetch(tag('og:image').replace('&#38;', '&'));
    const png = Buffer.from(await image.arrayBuffer());
    assert.equal(image.headers.get('content-type'), 'image/png');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
    assert.ok(png.length > 10_000 && png.length < 600_000, `${path} picture is ${png.length} bytes`);
  }
  assert.equal((await fetch(`${site.url}/og/nobody.png`)).status, 404);
  assert.equal((await fetch(`${site.url}/icon.png`)).status, 200);
  assert.equal((await fetch(`${site.url}/`, { method: 'HEAD' })).status, 200);
});
