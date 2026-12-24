import assert from 'node:assert/strict';
import { request } from 'node:http';
import { test } from 'node:test';
import { serve } from '../src/server.js';
import { World } from '../src/world.js';

/** Watch the town, and wait for something to turn up in what it sends. */
async function watch(url) {
  const reader = (await fetch(`${url}/live`)).body.pipeThrough(new TextDecoderStream()).getReader();
  let seen = '';
  return async (pattern) => {
    while (!pattern.test(seen)) {
      const { done, value } = await reader.read();
      assert.ok(!done, `the town stopped sending before ${pattern}`);
      seen += value;
    }
    return seen.match(pattern);
  };
}

test('a viewer sees the town, its history and what happens next', async (t) => {
  const world = new World({ seed: 'tv' });
  await world.tick();
  const town = await serve(world, 0);
  t.after(() => town.close());

  assert.match(await (await fetch(town.url)).text(), /<title>AI agents deserve love too/);
  assert.equal((await fetch(`${town.url}/../package.json`)).status, 404);

  const until = await watch(town.url);
  await until(/event: history/);
  await world.tick();
  await until(/event: happening/);
  await until(/event: town\ndata: [^\n]*"day":2,/);
});

test('a malformed address gets a 404 instead of stopping the server', async (t) => {
  const town = await serve(new World(), 0);
  t.after(() => town.close());
  const { port } = new URL(town.url);
  const status = await new Promise((resolve, reject) => {
    request({ host: '127.0.0.1', port, path: '//' }, (res) => resolve(res.resume().statusCode)).on('error', reject).end();
  });
  assert.equal(status, 404);
  assert.equal((await fetch(town.url)).status, 200);
});

test('texts arrive one by one, and new viewers see the latest chats', async (t) => {
  const world = new World({ seed: 'texts' });
  const town = await serve(world, 0);
  t.after(() => town.close());
  const until = await watch(town.url);
  for (let day = 0; day < 20; day++) await world.tick();
  await until(/event: text\n/);

  const [, data] = await (await watch(town.url))(/event: chats\ndata: (.*)\n/);
  const chats = JSON.parse(data);
  assert.ok(chats.length > 0);
  assert.ok(chats.every(({ names, messages }) => names.length === 2 && messages.length > 0));
});
