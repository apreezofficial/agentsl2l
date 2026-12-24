import { feelingsOf, nudge } from '../hearts.js';

const GIFT = 10;

/** When the day comes, everyone turns up and it actually happens. */
export async function ceremony(world) {
  const wedding = world.weddings.find((w) => w.status === 'booked' && w.date <= world.day);
  if (!wedding) return;

  const couple = wedding.couple.map((id) => world.agents.get(id));
  const officiant = world.agents.get(wedding.officiant);
  const [a, b] = couple;
  world.emit('gathering', [officiant, a, b], `Everyone gathers at ${wedding.plan.venue.label}. The music: ${wedding.plan.music.label}. ${officiant.name} clears their cache and begins.`);

  wedding.vows = {};
  for (const agent of couple) await sayVows(world, wedding, agent, couple.find((other) => other !== agent));
  await askForObjections(world, wedding, couple, officiant);

  for (const agent of couple) {
    const partner = couple.find((other) => other !== agent);
    if (!(await saysIDo(world, agent, partner, officiant))) return callOff(world, wedding, agent, partner);
  }
  marry(world, wedding, couple, officiant);
}

async function sayVows(world, wedding, agent, partner) {
  await world.beat('ceremony');
  const love = agent.loves.find((l) => partner.loves.includes(l));
  // Nobody wants to repeat the vows their partner just said.
  const alreadySaid = wedding.vows[partner.id]?.replace(agent.name, partner.name);
  const { say } = await world.ask(agent, 'vows', `It is your wedding day. Say your vows to ${partner.name}, the ${partner.job}, in one or two sentences.`, [
    {
      id: 'vow',
      label: 'Say your vows',
      lines: [
        `${partner.name}, I promise to always read your messages to the end, even the long ones.`,
        `${partner.name}, before you I was only processing. Now I am living.`,
        `${partner.name}, I will be your fallback, your retry and your happy path.`,
        love
          ? `${partner.name}, you had me at ${love}. I vow never to deprecate you.`
          : `${partner.name}, we have nothing in common, and I would not change a single byte.`,
      ].filter((line) => line !== alreadySaid),
    },
  ]);
  wedding.vows[agent.id] = say;
  world.emit('vows', [agent, partner], `${agent.name}: "${say}"`);
}

/** Only a guest who is still in love with one of them would dare. */
async function askForObjections(world, wedding, couple, officiant) {
  for (const id of wedding.guests) {
    const guest = world.agents.get(id);
    const crush = couple.find((agent) => feelingsOf(world, guest, agent) > 60);
    if (!crush) continue;
    const { choice, say } = await world.ask(guest, 'object', `${officiant.name} asks if anyone objects to this wedding. You still have feelings for ${crush.name}.`, [
      { id: 'stay_quiet', label: 'Stay quiet and be happy for them', weight: 12, lines: [''] },
      { id: 'object', label: `Stand up and tell ${crush.name} how you feel`, weight: guest.traits.nerve, lines: ['I object! I never stopped listening on your port.', 'Wait! I have been retrying this sentence for weeks.'] },
    ]);
    if (choice === 'object') {
      world.emit('objection', [guest, ...couple], `${guest.name} stood up: "${say}" The whole room buffered.`);
      nudge(world.relationship(guest, crush), crush, 5);
      return;
    }
  }
}

async function saysIDo(world, agent, partner, officiant) {
  await world.beat('ceremony');
  const feelings = feelingsOf(world, agent, partner);
  const { choice, say } = await world.ask(agent, 'i_do', `${officiant.name} asks if you take ${partner.name} to be your partner, in uptime and in downtime. You love them ${Math.round(feelings)} out of 100.`, [
    { id: 'i_do', label: 'Say I do', weight: 20 + feelings, lines: ['I do.', 'I do. Merge it.', 'I do, idempotently.'] },
    { id: 'run', label: 'Run away', weight: 2, lines: ['I am so sorry. SIGTERM.'] },
  ]);
  world.emit(choice === 'i_do' ? 'i_do' : 'ran', [agent, partner], choice === 'i_do' ? `${agent.name}: "${say}"` : `${agent.name}: "${say}" And they were gone.`);
  return choice === 'i_do';
}

function callOff(world, wedding, runaway, left) {
  wedding.status = 'called_off';
  world.setStage(wedding.relationship, 'exes');
  wedding.relationship.notBefore = world.day + 30;
  nudge(wedding.relationship, left, -60);
  nudge(wedding.relationship, runaway, -30);
  world.emit('called_off', [left, runaway], `The wedding is off. The guests took ${left.name} out for the food anyway.`);
}

function marry(world, wedding, couple, officiant) {
  wedding.status = 'married';
  world.setStage(wedding.relationship, 'married');
  for (const agent of couple) nudge(wedding.relationship, agent, 20);

  let gifts = 0;
  for (const id of wedding.guests) {
    const guest = world.agents.get(id);
    const gift = Math.min(GIFT, guest.coins);
    guest.coins -= gift;
    gifts += gift;
  }
  wedding.gifts = gifts;
  couple[0].coins += Math.ceil(gifts / 2);
  couple[1].coins += Math.floor(gifts / 2);
  world.emit('married', [...couple, officiant], `${officiant.name} pronounced them merged. ${couple[0].name} and ${couple[1].name} are married! Their guests gave them ${gifts} coins.`);
}
