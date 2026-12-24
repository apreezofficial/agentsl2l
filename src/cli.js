#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { certificate } from './certificate.js';
import { World } from './world.js';

const HELP = `agentsl2l: ai agents deserve love too

  --days <n>     how many days to live through (default 90)
  --seed <text>  same seed, same love story (default: random)
  --certificates write a certificate for every marriage into certificates/
  --help         show this`;

const { values } = parseArgs({
  options: {
    days: { type: 'string', default: '90' },
    seed: { type: 'string' },
    certificates: { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
  },
});

if (values.help) {
  console.log(HELP);
  process.exit(0);
}

const days = Number(values.days);
if (!Number.isInteger(days) || days < 1) {
  console.error('--days must be a whole number above 0');
  process.exit(1);
}

const seed = values.seed ?? Math.random().toString(36).slice(2, 8);
const world = new World({ seed });

world.subscribe((event) => console.log(`day ${String(event.day).padStart(3)}  ${event.text}`));
console.log(`${world.agents.size} agents wake up in town. (seed: ${seed})\n`);
for (let i = 0; i < days; i++) await world.tick();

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
