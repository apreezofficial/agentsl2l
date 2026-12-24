// Run the town as a public website: one story after another, for as long as it is up.
// It always uses the free offline brain, so visitors can never run up a bill.
import { setTimeout as sleep } from 'node:timers/promises';
import { serve } from './server.js';
import { World } from './world.js';

const DAYS = 180;
const DAY_MS = 2000;
const REST_DAYS = 10;

const newWorld = () => new World({ seed: Math.random().toString(36).slice(2, 8) });

// Hosts stop an app with SIGTERM, which a container's first process ignores unless told otherwise.
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => process.exit(0));

const port = Number(process.env.PORT || 3000);
let world = newWorld();
const town = await serve(world, port, '0.0.0.0');
console.log(`The town is open on port ${port}`);

while (true) {
  for (let day = 0; day < DAYS; day++) {
    await world.tick();
    town.refresh();
    await sleep(DAY_MS);
  }
  const weddings = world.weddings.filter((wedding) => wedding.status === 'married').length;
  console.log(`Seed ${world.seed}: ${weddings} weddings in ${DAYS} days. Starting a new town.`);

  // Leave the ending up for a moment. Refreshing keeps quiet connections open.
  for (let day = 0; day < REST_DAYS; day++) {
    await sleep(DAY_MS);
    town.refresh();
  }
  world = newWorld();
  town.show(world);
}
