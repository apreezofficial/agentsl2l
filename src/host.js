// Run the town as a public website: one town that goes on forever.
//
//   node src/host.js [folder]   where to keep the town (default ./town-data)
//
// The town runs on the free offline brain. With GROQ_API_KEY set, agents answer people
// with a real model, inside a daily limit.
import { setTimeout as sleep } from 'node:timers/promises';
import { createAdmissions, clean } from './admissions.js';
import { createGroqBrain } from './brain/groq.js';
import { createLocalBrain } from './brain/local.js';
import { createCards } from './cards.js';
import { serve } from './server.js';
import { createTalk } from './talk.js';
import { openStore } from './store.js';
import { openPostgresStore } from './store-postgres.js';
import { SYSTEMS } from './systems/index.js';
import { population } from './systems/population.js';
import { World } from './world.js';

/** How long the town takes over things, in milliseconds. PACE=0.1 makes everything ten times faster. */
const BEATS = { message: 2500, meeting: 5000, ceremony: 4000, night: 6000 };
const SAVE_EVERY = 20_000;
const HEAD_START = 60; // days a new town lives through before it opens, so there is something to see

const pace = Number(process.env.PACE || 1);
const beat = (kind) => sleep(BEATS[kind] * pace);
const options = { beat, systems: [...SYSTEMS, population] };

// With a database, failing to reach it stops the app: better than starting a new town over the old one.
const database = process.env.DATABASE_URL?.trim();
const store = database ? await openPostgresStore(database) : await openStore(process.argv[2] ?? 'town-data').catch((error) => {
  console.error(`This town will be forgotten when it stops, because it cannot be saved: ${error.message}`);
});
console.log(`The town is saved ${database ? 'in the database' : 'to a file'}.`);
const saved = await store?.load();
const world = saved ? World.from(saved, options) : await newTown();
console.log(`It is day ${world.day}, and ${world.agents.size} agents live here.`);

function isKind(words) {
  try {
    return Boolean(clean(words, 'text', 'a reply', 1, 200));
  } catch {
    return false;
  }
}

async function newTown() {
  const town = new World({ systems: options.systems, seed: Math.random().toString(36).slice(2, 8) });
  for (let day = 0; day < HEAD_START; day++) await town.tick();
  town.beat = beat;
  return town;
}

async function save() {
  try {
    await store?.save(world);
  } catch (error) {
    console.error(`Could not save the town: ${error.message}`);
  }
}
setInterval(save, SAVE_EVERY);

const port = Number(process.env.PORT || 3000);
// Set ADMIN_KEY to be able to take out any agent, not only your own.
const admissions = createAdmissions(world, { adminKey: process.env.ADMIN_KEY, onChange: save });

// Hosts stop an app with SIGTERM, which a container's first process ignores unless told otherwise.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, async () => {
    admissions.sayGoodbyes(); // whoever asked to leave should not be back after a restart
    await save();
    process.exit(0);
  });
}

const local = createLocalBrain(world.rng);
const brain = process.env.GROQ_API_KEY ? createGroqBrain({ apiKey: process.env.GROQ_API_KEY, model: process.env.GROQ_MODEL || undefined, fallback: local, ok: isKind }) : local;
const talk = createTalk(world, admissions, { brain });
console.log(`People are answered by the ${brain.name} brain.`);

await serve(world, port, { host: '0.0.0.0', admissions, talk, cards: createCards() });
console.log(`The town is open on port ${port}`);

while (true) {
  try {
    await world.tick();
  } catch (error) {
    // One bad day must not end the town.
    console.error(`Day ${world.day} went wrong:`, error);
  }
  admissions.sayGoodbyes();
  await beat('night');
}
