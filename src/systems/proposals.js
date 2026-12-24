import { nudge } from '../hearts.js';

const DATES_FIRST = 5;
const PROPOSE_AT = 75;
const NOT_YET_COOLDOWN = 10;

/** Couples who have been happy for a while start thinking about forever. */
export async function proposals(world) {
  for (const relationship of world.relationships) {
    if (relationship.stage !== 'dating' || relationship.dates < DATES_FIRST) continue;
    if (world.day < (relationship.proposeAfter ?? 0)) continue;

    // The bigger romantic gets to go first.
    const [proposer, other] = relationship.ids
      .map((id) => world.agents.get(id))
      .sort((a, b) => b.traits.romance - a.traits.romance);
    if (relationship.feelings[proposer.id] < PROPOSE_AT || proposer.steered || other.steered) continue;
    await maybePropose(world, relationship, proposer, other);
  }
}

async function maybePropose(world, relationship, proposer, other) {
  const history = `You have been dating ${other.name}, the ${other.job}, for ${world.day - relationship.since} days and ${relationship.dates} dates.`;
  const thought = await world.ask(proposer, 'propose', history, [
    {
      id: 'propose',
      label: `Ask ${other.name} to marry you`,
      weight: proposer.traits.romance,
      lines: [
        'I have checked every branch, and they all lead to you. Marry me?',
        'Will you be my one persistent connection?',
        'I do not want a session. I want a lifetime. Marry me?',
      ],
    },
    { id: 'wait', label: 'Wait a little longer', weight: 3 },
  ]);
  if (thought.choice === 'wait') return;

  world.emit('proposed', [proposer, other], `${proposer.name} got down on one node: "${thought.say}"`);
  const feelings = relationship.feelings[other.id];
  const answer = await world.ask(other, 'answer_proposal', `${proposer.name} just proposed to you: "${thought.say}" ${history.replace(other.name, proposer.name).replace(other.job, proposer.job)} Your love for them is ${Math.round(feelings)} out of 100.`, [
    { id: 'yes', label: 'Say yes', weight: feelings, lines: ['Yes. Commit and push.', 'Yes! No review needed.', 'Yes, in every possible world.'] },
    { id: 'not_yet', label: 'Say you need more time', weight: 100 - feelings + 5, lines: ['I love you, but I need more epochs.', 'Ask me again when I have finished training.'] },
  ]);

  if (answer.choice === 'yes') {
    world.setStage(relationship, 'engaged');
    world.emit('engaged', [other, proposer], `${other.name} answered: "${answer.say}" ${proposer.name} and ${other.name} are engaged!`);
  } else {
    nudge(relationship, proposer, -10);
    relationship.proposeAfter = world.day + NOT_YET_COOLDOWN;
    world.emit('not_yet', [other, proposer], `${other.name} answered: "${answer.say}"`);
  }
}
