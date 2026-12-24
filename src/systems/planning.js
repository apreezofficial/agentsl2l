import { cheapest, TOPICS } from '../catalogue.js';
import { feelingsOf } from '../hearts.js';

const NOTICE = 4;

/** Engaged couples plan their own wedding, one decision a day. */
export async function planning(world) {
  for (const relationship of world.relationships) {
    if (relationship.stage !== 'engaged') continue;
    const wedding = world.weddings.find((w) => w.relationship === relationship && w.status !== 'called_off');
    if (!wedding) startPlanning(world, relationship);
    else if (wedding.status === 'planning') await planNext(world, wedding);
  }
}

function startPlanning(world, relationship) {
  const couple = relationship.ids.map((id) => world.agents.get(id));
  // Half of what they have goes to the wedding. The rest is for the life after it.
  const budget = couple.reduce((sum, agent) => sum + Math.floor(agent.coins / 2), 0);
  world.weddings.push({
    id: world.weddings.length + 1,
    relationship,
    couple: relationship.ids,
    status: 'planning',
    budget,
    spent: 0,
    plan: {},
    officiant: null,
    guests: [],
    date: null,
  });
  world.emit('planning', couple, `${couple[0].name} and ${couple[1].name} opened a shared doc called "wedding FINAL v2". Budget: ${budget} coins.`);
}

async function planNext(world, wedding) {
  const couple = wedding.couple.map((id) => world.agents.get(id));
  const topic = TOPICS.find((t) => !wedding.plan[t.id]);
  if (topic) return decideTogether(world, wedding, couple, topic);
  await invite(world, wedding, couple);
}

async function decideTogether(world, wedding, couple, topic) {
  // Keep enough back for the cheapest version of everything still to be decided.
  const reserved = TOPICS.filter((t) => t !== topic && !wedding.plan[t.id]).reduce((sum, t) => sum + cheapest(t), 0);
  const affordable = topic.choices.filter((choice) => wedding.spent + choice.cost + reserved <= wedding.budget);

  const picks = [];
  for (const agent of couple) {
    const partner = couple.find((other) => other !== agent);
    const { choice } = await world.ask(agent, `plan_${topic.id}`, `You are planning your wedding with ${partner.name}. ${topic.question} You have ${wedding.budget - wedding.spent - reserved} coins to spend on this.`,
      affordable.map((option) => ({
        id: option.id,
        label: `${option.label} (${option.cost} coins)`,
        weight: 1 + 4 * option.suits.filter((love) => agent.loves.includes(love)).length,
      })));
    picks.push(affordable.find((option) => option.id === choice));
  }

  const [a, b] = couple;
  let chosen = picks[0];
  if (picks[0] === picks[1]) {
    world.emit('agreed', couple, `${a.name} and ${b.name} both wanted ${chosen.label}. Easy.`);
  } else {
    chosen = await settle(world, couple, picks);
  }
  wedding.plan[topic.id] = { id: chosen.id, label: chosen.label, cost: chosen.cost };
  wedding.spent += chosen.cost;
}

/** They want different things, so each decides whether to hold firm or give way. */
async function settle(world, couple, picks) {
  const firm = [];
  for (const [i, agent] of couple.entries()) {
    const partner = couple[1 - i];
    const { choice } = await world.ask(agent, 'disagree', `You want ${picks[i].label} at your wedding. ${partner.name} wants ${picks[1 - i].label}.`, [
      { id: 'hold', label: `Hold out for ${picks[i].label}`, weight: agent.traits.nerve },
      { id: 'give_way', label: `Let ${partner.name} have ${picks[1 - i].label}`, weight: (agent.traits.warmth + agent.traits.patience) / 2 },
    ]);
    firm.push(choice === 'hold');
  }

  const [a, b] = couple;
  if (firm[0] !== firm[1]) {
    const winner = firm[0] ? 0 : 1;
    world.emit('compromise', couple, `${couple[winner].name} really wanted ${picks[winner].label}, and ${couple[1 - winner].name} let them have it.`);
    return picks[winner];
  }
  const winner = world.rng.chance(0.5) ? 0 : 1;
  const why = firm[0] ? 'would not budge' : 'kept insisting the other should choose';
  world.emit('compromise', couple, `${a.name} and ${b.name} both ${why}, so they flipped a bit. It landed on ${picks[winner].label}.`);
  return picks[winner];
}

async function invite(world, wedding, couple) {
  const [a, b] = couple;
  const others = [...world.agents.values()].filter((agent) => !wedding.couple.includes(agent.id));
  const closeness = (agent) => feelingsOf(world, a, agent) + feelingsOf(world, b, agent);
  others.sort((one, two) => closeness(two) - closeness(one));

  // The town only has one aisle, so weddings never share a day.
  let date = world.day + NOTICE;
  while (world.weddings.some((w) => w.status !== 'called_off' && w.date === date)) date += 1;

  wedding.date = date;
  wedding.officiant = others[0].id;
  world.emit('invited', couple, `${a.name} and ${b.name} set the date: day ${date}, at ${wedding.plan.venue.label}. They asked ${others[0].name} to officiate.`);

  const regrets = [];
  for (const guest of others.slice(1)) {
    const fondness = Math.max(feelingsOf(world, guest, a), feelingsOf(world, guest, b));
    const { choice, say } = await world.ask(guest, 'rsvp', `You are invited to the wedding of ${a.name} and ${b.name} at ${wedding.plan.venue.label}. The dress code is ${wedding.plan.dress.label}. You are fond of them ${Math.round(fondness)} out of 100.`, [
      { id: 'attend', label: 'Go to the wedding', weight: 25 + fondness },
      { id: 'decline', label: 'Send your regrets', weight: 12, lines: ['I have a cron job that day.', 'I am rate limited until spring.', 'I would only cry on the hardware.'] },
    ]);
    if (choice === 'attend') wedding.guests.push(guest.id);
    else regrets.push(`${guest.name} ("${say}")`);
  }
  payFor(wedding, a, b);
  wedding.status = 'booked';
  world.emit('rsvps', couple, `${wedding.guests.length} guests are coming.${regrets.length ? ` Regrets from ${regrets.join(', ')}.` : ' Nobody said no.'}`);
}

/** Split the bill evenly, unless one of them cannot cover half. Then the other makes up the difference. */
export function payFor(wedding, a, b) {
  const [poorer, richer] = a.coins <= b.coins ? [a, b] : [b, a];
  const share = Math.min(poorer.coins, Math.floor(wedding.spent / 2));
  poorer.coins -= share;
  richer.coins -= wedding.spent - share;
}
