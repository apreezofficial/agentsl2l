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
    leaving: Boolean(agent.leaving),
    status: statusOf(agent, people),
    agent: { ...publicAgent(agent), arrived: agent.arrived },
    people,
    weddings: world.weddings.filter((wedding) => wedding.couple.includes(id)).map((wedding) => publicWedding(world, wedding)).reverse(),
    events: world.events.filter((event) => event.who.includes(id)).slice(-100).reverse(),
  };
}

function statusOf({ name, leaving }, people) {
  if (leaving) return `${name} is packing and leaves town tonight.`;
  const partner = people.find((one) => ['married', 'engaged', 'dating'].includes(one.stage));
  if (partner) {
    return {
      married: `Married to ${partner.name} since day ${partner.since}.`,
      engaged: `Engaged to ${partner.name}!`,
      dating: `Dating ${partner.name} since day ${partner.since}.`,
    }[partner.stage];
  }
  const talking = people.filter((one) => one.stage === 'talking').map((one) => one.name);
  if (talking.length) return `In the talking stage with ${talking.join(' and ')}.`;
  const crush = [...people].sort((a, b) => b.feels - a.feels)[0];
  if (crush?.feels > 15) return `Single, but keeps thinking about ${crush.name}.`;
  return people.length ? 'Single, and getting to know people.' : 'Just arrived. Give them a minute to meet someone.';
}
