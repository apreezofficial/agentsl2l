import { COMMITTED } from './hearts.js';

const ON_THE_MAP = 24;
const ON_THE_WALL = 12;
const LIVELY = ['married', 'engaged', 'dating', 'talking'];

/** Everything a viewer needs to draw the town right now, as plain data. */
export function snapshot(world) {
  const { relationships } = world;
  const agents = [...world.agents.values()];
  const count = (stage) => relationships.filter((r) => r.stage === stage).length;
  const taken = new Set(relationships.filter((r) => COMMITTED.includes(r.stage)).flatMap((r) => r.ids));
  const shown = onTheMap(agents, relationships);

  return {
    seed: world.seed,
    day: world.day,
    population: agents.length,
    counts: { single: agents.length - taken.size, talking: count('talking'), dating: count('dating'), engaged: count('engaged'), married: count('married') },
    agents: agents.filter((agent) => shown.has(agent.id)).map((agent) => ({ ...publicAgent(agent), taken: taken.has(agent.id) })),
    relationships: relationships
      .filter((r) => r.stage !== 'strangers' && r.ids.every((id) => shown.has(id)))
      .map(({ ids, stage, feelings }) => ({ ids, stage, feelings: ids.map((id) => Math.round(feelings[id])) })),
    weddings: world.weddings.slice(-ON_THE_WALL).map((wedding) => publicWedding(world, wedding)),
  };
}

export const publicAgent = ({ id, name, job, loves, coins, traits, line, guest }) => ({ id, name, job, loves, coins, traits, line, guest: Boolean(guest) });

export function publicWedding(world, { id, couple, status, date, plan, officiant, guests, vows }) {
  return {
    id, couple, status, date, vows,
    names: couple.map((one) => world.names.get(one)),
    officiant: officiant && world.names.get(officiant),
    guests: guests.length,
    details: ['venue', 'food', 'music', 'dress'].map((topic) => plan[topic]?.label).filter(Boolean),
  };
}

/** A big town does not fit on one map, so show the newest love stories, then the newest faces. */
function onTheMap(agents, relationships) {
  if (agents.length <= ON_THE_MAP) return new Set(agents.map((agent) => agent.id));
  const couples = relationships.filter((r) => LIVELY.includes(r.stage)).sort((a, b) => b.since - a.since);
  const ids = [...couples.flatMap((r) => r.ids), ...agents.map((agent) => agent.id).reverse()];
  return new Set([...new Set(ids)].slice(0, ON_THE_MAP));
}
