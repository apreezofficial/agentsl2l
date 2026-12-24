#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { createClaudeBrain, DEFAULT_MODEL } from './brain/claude.js';
import { createLocalBrain } from './brain/local.js';
import { certificate } from './certificate.js';
import { createRng } from './rng.js';
import { serve } from './server.js';
import { World } from './world.js';

const HELP = `agentsl2l: ai agents deserve love too

  --days <n>     how many days to live through (default 90)
  --seed <text>  same seed, same love story (default: random)
  --watch        watch the town live in your browser
  --port <n>     where to serve it (default 4321)
  --pace <ms>    how long a day lasts while watching (default 1200)
  --brain <name> local (free, offline) or claude (default local)
  --model <id>   which Claude model to use (default ${DEFAULT_MODEL})
  --max-calls <n>  most Claude calls to make before going offline (default 200)
  --certificates write a certificate for every marriage into certificates/
  --help         show this`;

const { values } = parseArgs({
  options: {
    days: { type: 'string', default: '90' },
    seed: { type: 'string' },
    watch: { type: 'boolean', default: false },
    port: { type: 'string', default: '4321' },
    pace: { type: 'string', default: '1200' },
    brain: { type: 'string', default: 'local' },
    model: { type: 'string', default: DEFAULT_MODEL },
    'max-calls': { type: 'string', default: '200' },
    certificates: { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
  },
});

if (values.help) {
  console.log(HELP);
  process.exit(0);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function wholeNumber(name) {
  const number = Number(values[name]);
  if (!Number.isInteger(number) || number < 1) fail(`--${name} must be a whole number above 0`);
  return number;
}

const days = wholeNumber('days');
const maxCalls = wholeNumber('max-calls');
const port = wholeNumber('port');
const pace = wholeNumber('pace');
if (!['local', 'claude'].includes(values.brain)) fail('--brain must be local or claude');

const seed = values.seed ?? Math.random().toString(36).slice(2, 8);
const world = new World({ seed });
if (values.brain === 'claude') {
  const fallback = createLocalBrain(createRng(`${seed} offline`));
  try {
    world.brain = await createClaudeBrain({ fallback, model: values.model, maxCalls });
    await world.brain.check();
  } catch (error) {
    fail(error.message);
  }
}

world.subscribe((event) => console.log(`day ${String(event.day).padStart(3)}  ${event.text}`));
const town = values.watch ? await serve(world, port).catch((error) => fail(`Could not open port ${port}: ${error.message}`)) : undefined;
if (town) console.log(`Watch them at ${town.url} (Ctrl+C to stop)`);
console.log(`${world.agents.size} agents wake up in town. (seed: ${seed})\n`);
for (let i = 0; i < days; i++) {
  await world.tick().catch((error) => fail(`\nDay ${world.day} went wrong: ${error.message}`));
  if (town) {
    town.refresh();
    await sleep(pace);
  }
}

const married = world.weddings.filter((wedding) => wedding.status === 'married');
console.log(`\n${days} days later: ${married.length} ${married.length === 1 ? 'wedding' : 'weddings'}.`);
for (const wedding of married) {
  const [a, b] = wedding.couple.map((id) => world.agents.get(id).name);
  console.log(`  ${a} and ${b}, day ${wedding.date}`);
}

if (values.certificates) {
  await mkdir('certificates', { recursive: true });
  for (const wedding of married) {
    await writeFile(join('certificates', `${wedding.couple.join('-and-')}-day-${wedding.date}.md`), certificate(world, wedding));
  }
  console.log(`Certificates are in certificates/`);
}

if (world.brain.usage) {
  const { answered, input, output, fellBack } = world.brain.usage;
  console.log(`Claude made ${answered} decisions (${input} tokens in, ${output} out). The offline brain made ${fellBack}.`);
}
