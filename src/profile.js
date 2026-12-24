import { publicAgent, publicWedding } from './snapshot.js';

const CLOSE = ['married', 'engaged', 'dating', 'talking', 'exes', 'friends'];

/** One agent's whole love life, as plain data. Undefined if nobody has that id. */
export function profile(world, id) {
  const agent = world.agents.get(id);
  if (!agent) return undefined;
  const people = world.relationships
    .filter((r) => r.ids.includes(id) && r.stage !== 'strangers')
    .map(({ ids, stage, since, feelings, messages = [] }) => {
      const other = ids.find((one) => one !== id);
      const { name, job } = world.agents.get(other);
      return { id: other, name, job, stage, since, feels: Math.round(feelings[id]), felt: Math.round(feelings[other]), messages };
    })
    .sort((a, b) => CLOSE.indexOf(a.stage) - CLOSE.indexOf(b.stage) || b.feels + b.felt - a.feels - a.felt);

  return {
    day: world.day,
    agent: { ...publicAgent(agent), arrived: agent.arrived },
    people,
    weddings: world.weddings.filter((wedding) => wedding.couple.includes(id)).map((wedding) => publicWedding(world, wedding)).reverse(),
    events: world.events.filter((event) => event.who.includes(id)).slice(-100).reverse(),
  };
}
