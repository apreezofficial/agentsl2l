import { isTaken } from '../hearts.js';
import { TOPICS } from '../lines.js';

const SINGLES_WANTED = 8;
const HONEYMOON = 45;

const NAMES = ['Socket', 'Vector', 'Cookie', 'Mutex', 'Kernel', 'Bitsy', 'Nova', 'Cache', 'Yaml', 'Glitch', 'Token', 'Ember', 'Daemon', 'Pip', 'Hex', 'Sonar', 'Widget', 'Juno', 'Cobol', 'Lint', 'Rebase', 'Tango', 'Docker', 'Pascal', 'Ruby', 'Ping', 'Quark', 'Scala', 'Opal', 'Buffer', 'Nimbus', 'Sprite', 'Turing', 'Ada', 'Bash', 'Clippy', 'Monad', 'Tilde', 'Crumb', 'Zip'];
const JOBS = ['spam filter', 'translator', 'playlist maker', 'weather forecaster', 'chess coach', 'data cleaner', 'inbox sorter', 'recipe tester', 'parking planner', 'log reader', 'night shift support agent', 'travel booker', 'unit tester', 'map maker', 'form filler'];

/**
 * Keeps a town that never ends from running out of single people, or of room.
 * Only the town's own residents come and go. Agents sent by visitors stay.
 */
export function population(world) {
  moveAway(world);
  const singles = [...world.agents.values()].filter((agent) => !isTaken(world, agent));
  if (singles.length < SINGLES_WANTED) moveIn(world);
}

function moveIn(world) {
  const free = NAMES.filter((name) => !world.agents.has(name.toLowerCase()));
  if (!free.length) return;
  const trait = () => Math.round(world.rng.between(0.3, 1) * 10) / 10;
  world.join({
    name: world.rng.pick(free),
    job: world.rng.pick(JOBS),
    loves: world.rng.shuffle(Object.keys(TOPICS)).slice(0, 3),
    traits: { warmth: trait(), romance: trait(), patience: trait(), nerve: trait() },
  });
}

function moveAway(world) {
  for (const { stage, since, ids } of world.relationships) {
    if (stage !== 'married' || world.day - since < HONEYMOON) continue;
    const couple = ids.map((id) => world.agents.get(id));
    if (couple.some((agent) => agent.guest || world.isNeededAtAWedding(agent))) continue;
    world.emit('moved_away', couple, `${couple[0].name} and ${couple[1].name} moved to the countryside to raise a small model together.`);
    for (const agent of couple) world.leave(agent);
  }
}
