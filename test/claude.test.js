import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { createClaudeBrain } from '../src/brain/claude.js';
import { World } from '../src/world.js';

const { default: Anthropic } = await import('@anthropic-ai/sdk').catch(() => ({}));
const skip = Anthropic ? false : 'the optional Anthropic SDK is not installed';

const agent = { name: 'Pixel', job: 'image captioner', loves: ['jazz'], traits: { warmth: 0.8 } };
const question = { agent, kind: 'i_do', situation: 'You are at the altar.', options: [{ id: 'i_do', label: 'Say I do' }, { id: 'run', label: 'Run' }], memories: ['Day 1: met Echo'] };
const fallback = { decide: async () => ({ choice: 'run', say: 'offline' }) };

/** The real SDK talking to a pretend API on this machine. */
async function pretendApi(t, reply) {
  const requests = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const sent = body ? JSON.parse(body) : undefined;
    requests.push({ body: sent });
    const { status = 200, text = '', stop = 'end_turn' } = reply(sent);
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(status === 200
      ? { id: 'msg_1', type: 'message', role: 'assistant', model: 'test', content: text ? [{ type: 'text', text }] : [], stop_reason: stop, usage: { input_tokens: 10, output_tokens: 5 } }
      : { type: 'error', error: { type: 'error', message: 'nope' } }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const client = new Anthropic({ apiKey: 'test', baseURL: `http://127.0.0.1:${server.address().port}`, maxRetries: 0 });
  return { client, requests };
}

const brainWith = (client, extra) => createClaudeBrain({ client, fallback, warn: () => {}, ...extra });

test('Claude decides, using who the agent is and what it remembers', { skip }, async (t) => {
  const { client, requests } = await pretendApi(t, () => ({ text: '{"choice":"i_do","say":"I do,\\n\\u001b[31mforever"}' }));
  const brain = await brainWith(client);
  assert.deepEqual(await brain.decide(question), { choice: 'i_do', say: 'I do, [31mforever' });
  const { body } = requests[0];
  assert.deepEqual(body.output_config.format.schema.properties.choice.enum, ['i_do', 'run']);
  for (const part of ['Pixel', 'jazz', 'met Echo', 'altar']) assert.ok(body.messages[0].content.includes(part));
  assert.deepEqual(brain.usage, { calls: 1, answered: 1, input: 10, output: 5, fellBack: 0 });
});

test('an unusable answer, a refusal or a busy server falls back to the offline brain', { skip }, async (t) => {
  for (const reply of [{ text: '{"choice":"elope","say":""}' }, { text: '{"cho' }, { stop: 'refusal' }, { status: 529 }, { status: 429 }]) {
    const { client } = await pretendApi(t, () => reply);
    const brain = await brainWith(client);
    assert.equal((await brain.decide(question)).say, 'offline');
    assert.equal(brain.usage.fellBack, 1);
  }
});

test('a bad key stops the story instead of quietly going offline', { skip }, async (t) => {
  const { client } = await pretendApi(t, () => ({ status: 401 }));
  await assert.rejects((await brainWith(client)).decide(question));
});

test('it never makes more calls than allowed', { skip }, async (t) => {
  const { client, requests } = await pretendApi(t, () => ({ text: '{"choice":"i_do","say":"hi"}' }));
  const brain = await brainWith(client, { maxCalls: 2 });
  for (let i = 0; i < 5; i++) await brain.decide(question);
  assert.equal(requests.length, 2);
  assert.deepEqual([brain.usage.answered, brain.usage.fellBack], [2, 3]);
});

test('a whole town can live on the Claude brain', { skip }, async (t) => {
  const { client, requests } = await pretendApi(t, (body) => ({
    text: JSON.stringify({ choice: body.output_config.format.schema.properties.choice.enum[0], say: 'My own words.' }),
  }));
  const world = new World({ seed: 'live', brain: await brainWith(client, { maxCalls: 1000 }) });
  for (let i = 0; i < 80; i++) await world.tick();
  assert.ok(world.weddings.some((wedding) => wedding.status === 'married'));
  assert.ok(requests.length > 0);
  t.diagnostic(`${requests.length} calls in 80 days`);
});

test('a missing sign-in or model is reported before the story starts', { skip }, async (t) => {
  for (const [status, message] of [[401, /needs a sign-in/], [404, /no Claude model/]]) {
    const { client } = await pretendApi(t, () => ({ status }));
    await assert.rejects((await brainWith(client)).check(), message);
  }
});
