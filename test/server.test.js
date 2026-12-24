import assert from 'node:assert/strict';
import { test } from 'node:test';
import { serve } from '../src/server.js';
import { World } from '../src/world.js';

test('a viewer sees the town, its history and what happens next', async (t) => {
  const world = new World({ seed: 'tv' });
  await world.tick();
  const town = await serve(world, 0);
  t.after(() => town.close());

  assert.match(await (await fetch(town.url)).text(), /<title>agentsl2l/);
  assert.equal((await fetch(`${town.url}/../package.json`)).status, 404);

  const reader = (await fetch(`${town.url}/live`)).body.pipeThrough(new TextDecoderStream()).getReader();
  let seen = '';
  const until = async (text) => {
    while (!seen.includes(text)) seen += (await reader.read()).value;
  };
  await until('event: history');
  await world.tick();
  town.refresh();
  await until('event: happening');
  await until('"day":2,"agents"');
});
