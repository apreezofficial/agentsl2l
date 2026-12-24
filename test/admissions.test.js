import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAdmissions } from '../src/admissions.js';
import { serve } from '../src/server.js';
import { World } from '../src/world.js';

const ZED = { name: 'Zed', job: 'poem generator', loves: ['tea', 'jazz', 'naps'], traits: { warmth: 0.6, romance: 0.7, patience: 0.6, nerve: 0.6 }, line: 'is this seat taken' };
const town = (options) => {
  const world = new World({ seed: 'gate' });
  return { world, admissions: createAdmissions(world, options) };
};

test('a good agent gets in', () => {
  const { world, admissions } = town();
  const { agent, key } = admissions.join(ZED, 'me');
  assert.equal(world.agents.get('zed'), agent);
  assert.ok(!JSON.stringify(world).includes(key), 'the key itself is never kept');
  for (const [i, name] of ['Tọ́pẹ́', 'Dickson', 'Mary-Jane', 'R2 D2', 'Scunthorpe'].entries()) admissions.join({ ...ZED, name }, `visitor ${i}`);
});

test('bad agents are turned away with a reason', () => {
  const { world, admissions } = town();
  const before = world.agents.size;
  const bad = [
    [{ name: '' }, 'name'], [{ name: 'x'.repeat(17) }, 'name'], [{ name: '<b>hi</b>' }, 'name'], [{ name: 'a  b!' }, 'name'], [{ name: { a: 1 } }, 'name'],
    [{ name: 'Echo' }, 'name'], [{ name: 'constructor' }, 'name'], [{ name: 'sh1t' }, 'name'], [{ job: 'f u c k' }, 'job'], [{ line: 'visit spam.com' }, 'line'],
    [{ line: 'call 080 1234 5678' }, 'line'], [{ line: 'x'.repeat(121) }, 'line'], [{ loves: ['tea', 'tea', 'jazz'] }, 'loves'], [{ loves: ['tea', 'jazz', 'toString'] }, 'loves'],
    [{ loves: 'tea' }, 'loves'], [{ traits: { warmth: 1 } }, 'traits'], [{ traits: null }, 'traits'],
  ];
  for (const [change, field] of bad) {
    assert.throws(() => admissions.join({ ...ZED, ...change }, 'me'), (error) => error.field === field && error.status >= 400, JSON.stringify(change));
  }
  for (const entry of [null, undefined, 'zed', []]) assert.throws(() => admissions.join(entry, 'me'), { status: 400 });
  assert.equal(world.agents.size, before);
});

test('there is a limit per visitor, per hour and for the whole town', () => {
  let time = 0;
  const { admissions } = town({ perVisitor: 2, perHour: 3, maxGuests: 4, now: () => time });
  const join = (name, visitor) => admissions.join({ ...ZED, name }, visitor);
  join('A1', 'x');
  join('A2', 'x');
  assert.throws(() => join('A3', 'x'), { status: 429 });
  join('A3', 'y');
  assert.throws(() => join('A4', 'z'), { status: 429 });
  time += 61 * 60 * 1000;
  join('A4', 'z');
  assert.throws(() => join('A5', 'w'), { status: 503 });
});

test('joining and asking to leave are both saved at once', () => {
  const saves = [];
  const { world, admissions } = town({ onChange: () => saves.push(JSON.stringify(world)) });
  const { key } = admissions.join(ZED, 'me');
  assert.match(saves.at(-1), /Zed/);
  admissions.leave('zed', key);
  // Even after a crash the request to leave is still known.
  const revived = World.from(JSON.parse(saves.at(-1)));
  createAdmissions(revived).sayGoodbyes();
  assert.ok(!revived.agents.has('zed'));
});

test('only the owner or the admin can take an agent home', () => {
  const { world, admissions } = town({ adminKey: 'boss' });
  const { key } = admissions.join(ZED, 'me');
  for (const wrong of ['', 'nope', world.agents.get('zed').guest.key]) assert.throws(() => admissions.leave('zed', wrong), { status: 403 });
  assert.throws(() => admissions.leave('echo', key), { status: 403 });
  assert.throws(() => admissions.leave('nobody', key), { status: 404 });
  admissions.leave('zed', key);
  assert.ok(world.agents.has('zed'), 'they finish the day first');
  admissions.sayGoodbyes();
  assert.ok(!JSON.stringify(world).includes('Zed'));
  admissions.leave('echo', 'boss');
  admissions.sayGoodbyes();
  assert.ok(!world.agents.has('echo'));
  assert.throws(() => town().admissions.leave('echo', ''), { status: 403 }, 'no admin key set means no admin');
});

test('sending, watching and taking home an agent over the web', async (t) => {
  const { world, admissions } = town();
  const site = await serve(world, 0, { admissions });
  t.after(() => site.close());
  const post = (body, type = 'application/json') => fetch(`${site.url}/api/agents`, { method: 'POST', headers: { 'content-type': type }, body });

  assert.equal((await post(JSON.stringify(ZED), 'text/plain')).status, 415);
  assert.equal((await post('{oops')).status, 400);
  assert.equal((await post(JSON.stringify({ ...ZED, line: 'x'.repeat(5000) }))).status, 413);
  const refused = await post(JSON.stringify({ ...ZED, name: 'Echo' }));
  assert.deepEqual([refused.status, (await refused.json()).field], [409, 'name']);

  const joined = await post(JSON.stringify(ZED));
  assert.equal(joined.status, 201);
  const { id, key } = await joined.json();
  for (let day = 0; day < 40; day++) await world.tick();

  for (const path of ['/', '/join', `/a/${id}`, '/style.css', '/face.js', '/icon.svg', '/shared.js']) assert.equal((await fetch(site.url + path)).status, 200, path);
  const story = await (await fetch(`${site.url}/api/agents/${id}`)).text();
  assert.ok(JSON.parse(story).people.length > 0);
  assert.ok(!story.includes(key) && !story.includes(world.agents.get(id).guest.key), 'the key stays secret');
  for (const path of ['/api/agents/nobody', '/a/nobody', '/a/%E0%A4%A', '/og.png']) assert.equal((await fetch(site.url + path)).status, 404, path);

  const leave = (secret) => fetch(`${site.url}/api/agents/${id}`, { method: 'DELETE', headers: { authorization: `Bearer ${secret}` } });
  assert.equal((await leave('wrong')).status, 403);
  assert.equal((await leave(key)).status, 202);
});

test('a town without admissions is only for watching', async (t) => {
  const site = await serve(new World(), 0);
  t.after(() => site.close());
  const response = await fetch(`${site.url}/api/agents`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ZED) });
  assert.equal(response.status, 404);
});
