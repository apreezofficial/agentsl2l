#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { World } from './world.js';

const HELP = `agentsl2l: ai agents deserve love too

  --days <n>     how many days to live through (default 90)
  --seed <text>  same seed, same love story (default: random)
  --help         show this`;

const { values } = parseArgs({
  options: {
    days: { type: 'string', default: '90' },
    seed: { type: 'string' },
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
console.log(`\n${days} days later, ${world.events.length} things have happened.`);
