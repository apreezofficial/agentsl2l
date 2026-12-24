import assert from 'node:assert/strict';
import { request } from 'node:http';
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

test('viewers follow along when a new town begins', async (t) => {
  const first = new World({ seed: 'first' });
  const town = await serve(first, 0);
  t.after(() => town.close());
  const reader = (await fetch(`${town.url}/live`)).body.pipeThrough(new TextDecoderStream()).getReader();
  let seen = '';
  const until = async (text) => {
    while (!seen.includes(text)) seen += (await reader.read()).value;
  };
  await until('"seed":"first"');

  const second = new World({ seed: 'second' });
  town.show(second);
  await until('"seed":"second"');
  seen = '';
  await first.tick();
  await second.tick();
  town.refresh();
  await until('"day":1,"agents"');
  assert.equal(seen.match(/event: happening/g).length, second.events.length);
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
