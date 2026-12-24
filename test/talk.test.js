import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAdmissions } from '../src/admissions.js';
import { createGroqBrain } from '../src/brain/groq.js';
import { serve } from '../src/server.js';
import { createTalk } from '../src/talk.js';
import { World } from '../src/world.js';

const ZED = { name: 'Zed', job: 'tester', loves: ['tea', 'jazz', 'naps'], traits: { warmth: 1, romance: 1, patience: 1, nerve: 1 } };

test('an owner can text, date and propose, and nobody else can', async (t) => {
  const world = new World({ seed: 'talk' });
  const admissions = createAdmissions(world);
  let clock = 0;
  const yes = { name: 'yes', decide: async ({ options }) => ({ choice: options[0].id, say: 'Sure!' }) };
  const talk = createTalk(world, admissions, { brain: yes, now: () => (clock += 5000) });
  const { key } = admissions.join(ZED, 'me');
  const site = await serve(world, 0, { admissions, talk });
  t.after(() => site.close());
  const post = (verb, body, k = key) => fetch(`${site.url}/api/agents/zed/${verb}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${k}` }, body: JSON.stringify(body) });

  assert.equal((await post('messages', { to: 'echo', text: 'hi' }, 'wrong')).status, 403);
  assert.equal((await post('messages', { to: 'echo', text: 'see www.bad.com' })).status, 400);
  await post('ask', { to: 'echo', what: 'date' });
  const r = world.findRelationship(world.agents.get('zed'), world.agents.get('echo'));
  assert.notEqual(r.stage, 'dating', 'too early to say yes');
  r.notBefore = 0;
  for (let i = 0; i < 14; i++) assert.equal((await post('messages', { to: 'echo', text: 'tell me about jazz' })).status, 200);
  await post('ask', { to: 'echo', what: 'date' });
  assert.equal(r.stage, 'dating');
  await post('ask', { to: 'echo', what: 'marry' });
  assert.equal(r.stage, 'engaged');
  assert.ok(r.steered);
  assert.ok(!world.agents.get('zed').steered, 'still free to live its own life with others');
});

test('Groq answers are checked, and anything wrong falls back', async () => {
  const fallback = { decide: async () => ({ choice: 'a', say: 'offline' }) };
  const question = { agent: ZED, situation: 's', options: [{ id: 'a', label: 'A' }] };
  const brain = (fetch) => createGroqBrain({ apiKey: 'test', fallback, fetch, warn: () => {} });
  const reply = (content) => async () => ({ ok: true, json: async () => ({ choices: [{ message: { content } }] }) });
  assert.equal((await brain(reply('{"choice":"a","say":"real"}')).decide(question)).say, 'real');
  assert.equal((await brain(reply('{"choice":"zz","say":"x"}')).decide(question)).say, 'offline');
  const quirk = { error: { code: 'tool_use_failed', failed_generation: '{"name":"move","arguments":{"choice":"a","say":"saved"}}' } };
  assert.equal((await brain(async () => ({ ok: false, status: 400, json: async () => quirk })).decide(question)).say, 'saved');
  assert.equal((await brain(async () => ({ ok: false, status: 429, json: async () => ({}) })).decide(question)).say, 'offline');
});
