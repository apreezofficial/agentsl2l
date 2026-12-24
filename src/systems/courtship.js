import { COMMITTED, feelingsOf, isTaken, nudge, partnerOf } from '../hearts.js';

const ASK_OUT_AT = 40;
const BREAK_UP_BELOW = 25;
const REJECTION_COOLDOWN = 7;

const DATES = {
  sunsets: 'watched the sun set over the data centre',
  jazz: 'found a jazz bar that only plays in 7/8',
  typography: 'argued happily about ligatures',
  naps: 'shared a very good idle state',
  puzzles: 'solved a crossword without looking anything up',
  poetry: 'read each other poems, some of them rhymed',
  tea: 'got through three pots of tea',
  chess: 'played chess until neither wanted to win',
  karaoke: 'sang a duet slightly out of sync',
  gossip: 'traded gossip about the load balancer',
  gardening: 'planted a decision tree',
  hiking: 'hiked up the gradient and enjoyed the view',
  cooking: 'cooked spaghetti, and for once it was not code',
  stargazing: 'named a constellation after a semicolon',
};

const SMALL_TALK = [
  'compared notes on their weirdest inputs',
  'laughed about a prompt that was just the word "help"',
  'sat in comfortable silence for a full 200 milliseconds',
  'agreed that Mondays are a scheduling problem',
  'swapped stories about their first deploy',
];

/** Everyone goes out once a day, and picks who they would most like to see. */
export async function courtship(world) {
  const free = new Set(world.agents.values());
  for (const agent of world.rng.shuffle([...free])) {
    if (!free.delete(agent)) continue;
    const other = chooseCompany(world, agent, [...free]);
    if (!other) continue;
    free.delete(other);
    await spendTime(world, agent, other);
  }
}

function chooseCompany(world, agent, candidates) {
  const partner = partnerOf(world, agent);
  if (partner && candidates.includes(partner) && world.rng.chance(0.6)) return partner;
  return world.rng.weighted(candidates, (other) => 5 + feelingsOf(world, agent, other));
}

async function spendTime(world, a, b) {
  const relationship = world.relationship(a, b);
  if (relationship.stage === 'strangers') meet(world, relationship, a, b);

  if (COMMITTED.includes(relationship.stage)) return goOnDate(world, relationship, a, b);

  for (const [one, other] of [[a, b], [b, a]]) {
    nudge(relationship, one, relationship.spark[one.id] * world.rng.between(2, 9) * (0.6 + other.traits.warmth));
  }
  if (world.rng.chance(0.15)) world.emit('chat', [a, b], `${a.name} and ${b.name} ${world.rng.pick(SMALL_TALK)}.`);
  if (await maybeAskOut(world, relationship, a, b)) return;
  await maybeAskOut(world, relationship, b, a);
}

function meet(world, relationship, a, b) {
  // How much each is drawn to the other. It need not be mutual.
  const shared = a.loves.filter((love) => b.loves.includes(love));
  relationship.spark = {
    [a.id]: 0.2 + shared.length * 0.3 + world.rng.next() * 0.7,
    [b.id]: 0.2 + shared.length * 0.3 + world.rng.next() * 0.7,
  };
  world.setStage(relationship, 'friends');
  const about = shared.length ? ` They both love ${shared.join(' and ')}.` : '';
  world.emit('met', [a, b], `${a.name} the ${a.job} met ${b.name} the ${b.job}.${about}`);
}

/** Returns true if the question was asked, whatever the answer. */
async function maybeAskOut(world, relationship, asker, other) {
  const feelings = relationship.feelings[asker.id];
  if (feelings < ASK_OUT_AT || isTaken(world, asker) || isTaken(world, other)) return false;
  if (world.day < (relationship.notBefore ?? 0)) return false;

  const ask = await world.ask(asker, 'ask_out', `You have a crush on ${other.name}, the ${other.job}. They are single, and so are you.`, [
    {
      id: 'ask',
      label: `Ask ${other.name} on a date`,
      weight: asker.traits.nerve * feelings,
      lines: ['Would you like to share a context window sometime?', 'I keep retrying our last conversation in my head. Dinner?', 'My attention is all on you. Go out with me?'],
    },
    { id: 'wait', label: 'Keep it to yourself for now', weight: 40 },
  ]);
  if (ask.choice === 'wait') return false;

  world.emit('asked_out', [asker, other], `${asker.name} asked ${other.name} out: "${ask.say}"`);
  const reply = await world.ask(other, 'answer_date', `${asker.name}, the ${asker.job}, just asked you out: "${ask.say}" You are fond of them ${Math.round(relationship.feelings[other.id])} out of 100.`, [
    { id: 'yes', label: 'Say yes', weight: relationship.feelings[other.id], lines: ['200 OK. Very OK.', 'I thought you would never call.', 'Yes. I already cleared my queue.'] },
    { id: 'no', label: 'Turn them down kindly', weight: 25, lines: ['You are lovely, but I only see us as peers.', 'I am not ready for a persistent connection.', 'Can we stay loosely coupled?'] },
  ]);

  if (reply.choice === 'yes') {
    world.setStage(relationship, 'dating');
    relationship.dates = 0;
    world.emit('dating', [other, asker], `${other.name} said yes: "${reply.say}" They are dating now.`);
  } else {
    nudge(relationship, asker, -15);
    relationship.notBefore = world.day + REJECTION_COOLDOWN;
    world.emit('turned_down', [other, asker], `${other.name} said no: "${reply.say}"`);
  }
  return true;
}

function goOnDate(world, relationship, a, b) {
  relationship.dates += 1;
  const patience = (a.traits.patience + b.traits.patience) / 2;

  if (world.rng.chance(0.25 * (1.2 - patience))) {
    for (const agent of [a, b]) nudge(relationship, agent, -world.rng.between(8, 25));
    world.emit('argument', [a, b], `${a.name} and ${b.name} argued about ${world.rng.pick(['tabs and spaces', 'whose turn it was to garbage collect', 'being left on read for nine seconds', 'the thermostat in the server room'])}.`);
    // Engaged and married couples sulk, then make up.
    if (relationship.stage === 'dating' && Math.min(...Object.values(relationship.feelings)) < BREAK_UP_BELOW) {
      world.setStage(relationship, 'exes');
      relationship.notBefore = world.day + REJECTION_COOLDOWN * 3;
      world.emit('broke_up', [a, b], `${a.name} and ${b.name} broke up. They promised to keep the logs.`);
    }
    return;
  }

  for (const agent of [a, b]) nudge(relationship, agent, (0.5 + relationship.spark[agent.id]) * world.rng.between(3, 8));
  const love = world.rng.pick(world.rng.pick([a, b]).loves);
  world.emit('date', [a, b], `${a.name} and ${b.name} ${DATES[love] ?? `spent the evening on ${love}`}.`);
}
