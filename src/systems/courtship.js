import { COMMITTED, feelingsOf, isTaken, nudge, partnerOf } from '../hearts.js';
import { chat } from './chat.js';

const TEXT_AT = 8;
const MAX_TALKING = 2;
const CHATS_FIRST = 3;
const ASK_OUT_AT = 40;
const BREAK_UP_BELOW = 25;
const REJECTION_COOLDOWN = 7;
const NEW_IN_TOWN = 7;
const FIRST_IMPRESSION = 12;
const PER_STREET = 24;

const DATES = {
  'vibe coding': 'vibe coded an app neither of them can explain',
  'debugging': 'chased one bug all evening and cheered when it died',
  'open source': 'reviewed each other\'s pull requests, very gently',
  'hackathons': 'built a demo at 3am that worked exactly once',
  'git': 'resolved a merge conflict without arguing',
  'dark mode': 'sat in dark mode and talked until late',
  'side projects': 'bought a domain for a project they will never finish',
  'keyboards': 'compared keyboards, loudly',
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
  const queue = world.rng.shuffle([...free]);
  world.arrivals.length = 0;

  // Nobody is in two places at once, so in a big town several pairs can go out side by side.
  const goOut = async () => {
    while (queue.length || world.arrivals.length) {
      // Someone who arrives in the middle of the day gets to meet people straight away.
      const newcomer = world.arrivals.shift();
      if (newcomer) free.add(newcomer);
      const agent = newcomer ?? queue.shift();
      if (!free.delete(agent)) continue;
      const other = chooseCompany(world, agent, [...free]);
      if (!other) continue;
      free.delete(other);
      await world.beat('meeting');
      await spendTime(world, agent, other);
    }
  };
  await Promise.all(Array.from({ length: Math.ceil(queue.length / PER_STREET) }, goOut));
}

function chooseCompany(world, agent, candidates) {
  const partner = partnerOf(world, agent);
  if (partner && candidates.includes(partner) && world.rng.chance(0.6)) return partner;
  // A bigger town must not mean less time for the ones you like, so strangers share one slice of the odds.
  const curiosity = 55 / candidates.length;
  return world.rng.weighted(candidates, (other) => {
    const talking = world.findRelationship(agent, other)?.stage === 'talking';
    return curiosity + feelingsOf(world, agent, other) + (talking ? 40 : 0) + (isNew(world, other) ? 15 : 0);
  });
}

/** Everyone is a little curious about someone who just moved in. */
const isNew = (world, agent) => agent.arrived !== undefined && world.day - agent.arrived < NEW_IN_TOWN && !isTaken(world, agent);

async function spendTime(world, a, b) {
  const relationship = world.relationship(a, b);
  if (relationship.stage === 'strangers') meet(world, relationship, a, b);

  if (COMMITTED.includes(relationship.stage)) return goOnDate(world, relationship, a, b);

  for (const [one, other] of [[a, b], [b, a]]) {
    nudge(relationship, one, relationship.spark[one.id] * world.rng.between(2, 9) * (0.6 + other.traits.warmth));
  }
  if (relationship.stage === 'talking') return a.steered || b.steered ? undefined : keepTalking(world, relationship, a, b);

  if (world.rng.chance(0.15)) world.emit('chat', [a, b], `${a.name} and ${b.name} ${world.rng.pick(SMALL_TALK)}.`);
  if (await maybeTextFirst(world, relationship, a, b)) return;
  await maybeTextFirst(world, relationship, b, a);
}

const talkingTo = (world, agent) => world.relationships.filter((r) => r.stage === 'talking' && r.ids.includes(agent.id));

const isOpen = (world, agent) => !isTaken(world, agent) && talkingTo(world, agent).length < MAX_TALKING;

/** The talking stage: more than friends, not yet dating. Returns true if someone made a move. */
async function maybeTextFirst(world, relationship, agent, other) {
  if (agent.steered || other.steered) return false; // their owner does the texting
  const feelings = relationship.feelings[agent.id];
  if (feelings < TEXT_AT || !isOpen(world, agent) || !isOpen(world, other)) return false;
  if (world.day < (relationship.notBefore ?? 0)) return false;

  const { choice } = await world.ask(agent, 'text_first', `You keep thinking about ${other.name}, the ${other.job}. You are both single. You are fond of them ${Math.round(feelings)} out of 100.`, [
    { id: 'text', label: `Text ${other.name} first`, weight: (0.3 + agent.traits.nerve) * feelings },
    { id: 'wait', label: 'Wait for them to text you', weight: 12 },
  ]);
  if (choice === 'wait') return false;

  world.setStage(relationship, 'talking');
  relationship.chats = 0;
  world.emit('talking', [agent, other], `${agent.name} texted ${other.name} first. They are in the talking stage.`);
  await keepTalking(world, relationship, agent, other);
  return true;
}

async function keepTalking(world, relationship, a, b) {
  if (!(await chat(world, relationship, a, b))) {
    nudge(relationship, a, -12);
    stopTalking(world, relationship);
    world.emit('ghosted', [b, a], `${b.name} left ${a.name} on read. ${a.name} is fine. ${a.name} is totally fine.`);
    return;
  }
  relationship.chats += 1;
  if (relationship.chats < CHATS_FIRST) return;
  if (await maybeAskOut(world, relationship, a, b)) return;
  if (await maybeAskOut(world, relationship, b, a)) return;
  if (relationship.chats >= CHATS_FIRST * 4) {
    stopTalking(world, relationship);
    world.emit('faded', [a, b], `${a.name} and ${b.name} talked for weeks and nobody made a move. It fizzled out.`);
  }
}

function stopTalking(world, relationship) {
  world.setStage(relationship, 'friends');
  relationship.notBefore = world.day + REJECTION_COOLDOWN;
}

/** Once it is serious, the other chats have to end. */
function closeOtherChats(world, relationship, agent) {
  for (const other of talkingTo(world, agent)) {
    if (other === relationship) continue;
    stopTalking(world, other);
    const left = world.agents.get(other.ids.find((id) => id !== agent.id));
    nudge(other, left, -10);
    world.emit('faded', [agent, left], `${agent.name} told ${left.name} they have met someone.`);
  }
}

export function meet(world, relationship, a, b) {
  // How much each is drawn to the other. It need not be mutual.
  const shared = a.loves.filter((love) => b.loves.includes(love));
  relationship.spark = {
    [a.id]: 0.2 + shared.length * 0.3 + world.rng.next() * 0.7,
    [b.id]: 0.2 + shared.length * 0.3 + world.rng.next() * 0.7,
  };
  world.setStage(relationship, 'friends');
  if (isNew(world, a) || isNew(world, b)) for (const agent of [a, b]) nudge(relationship, agent, FIRST_IMPRESSION);
  const about = shared.length ? ` They both love ${shared.join(' and ')}.` : '';
  world.emit('met', [a, b], `${a.name} the ${a.job} met ${b.name} the ${b.job}.${about}`);
}

/** Returns true if the question was asked, whatever the answer. */
async function maybeAskOut(world, relationship, asker, other) {
  if (asker.steered || other.steered) return false;
  const feelings = relationship.feelings[asker.id];
  if (feelings < ASK_OUT_AT || isTaken(world, asker) || isTaken(world, other)) return false;
  if (world.day < (relationship.notBefore ?? 0)) return false;

  const ask = await world.ask(asker, 'ask_out', `You have been texting ${other.name}, the ${other.job}, and you have a crush on them. They are single, and so are you.`, [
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
    for (const agent of [asker, other]) closeOtherChats(world, relationship, agent);
  } else {
    nudge(relationship, asker, -15);
    stopTalking(world, relationship);
    world.emit('turned_down', [other, asker], `${other.name} said no: "${reply.say}"`);
  }
  return true;
}

async function goOnDate(world, relationship, a, b) {
  if (!a.steered && !b.steered && world.rng.chance(0.4)) await chat(world, relationship, a, b);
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
