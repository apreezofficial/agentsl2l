import { nudge } from '../hearts.js';
import { anyTopic, COUPLE, DRY, GOODNIGHTS, REACTIONS, TONES, TOPICS } from '../lines.js';

const REMEMBER = 60;
const NO_REPEATS = 14;

/**
 * Two agents text each other. Each message is that agent's own choice.
 * Returns false if one of them was left on read.
 */
export async function chat(world, relationship, a, b) {
  const talking = relationship.stage === 'talking';
  const talk = conversation(world, relationship, a, b);
  const topic = talking ? pickTopic(world, a, b) : undefined;
  const pairs = topic ? TOPICS[topic] ?? anyTopic(topic) : COUPLE;

  // Everyone has one line of their own. It only works the first time.
  const usedLine = relationship.usedLine ?? [];
  const canUseLine = talking && a.line && !usedLine.includes(a.id);
  const opener = await talk.send(a, `Send ${b.name} a message.`, [
    { id: 'open', label: talking ? `Ask about ${topic}` : 'Say something sweet', weight: 1, lines: firsts(pairs) },
    ...(canUseLine ? [{ id: 'own_line', label: 'Use your own signature line', weight: 3, lines: [a.line] }] : []),
  ]);
  if (opener === 'own_line') relationship.usedLine = [...usedLine, a.id];

  const fondness = relationship.feelings[b.id] / 100;
  const reply = await talk.send(b, `Answer ${a.name}.`, [
    { id: 'keen', label: 'Answer properly', weight: 0.6 + b.traits.warmth + fondness, lines: opener === 'own_line' ? REACTIONS : answersTo(talk.last(), pairs) },
    ...(talking ? [
      { id: 'dry', label: 'Give a dry, short answer', weight: 0.5 * (1.1 - b.traits.warmth), lines: DRY },
      { id: 'ghost', label: 'Leave them on read', weight: 0.06 * (1.2 - fondness), silent: true },
    ] : []),
  ]);
  if (reply === 'ghost') return false;
  if (!talking) return true;

  const tone = await talk.send(a, 'Keep the conversation going.', [
    { id: 'flirt', label: 'Flirt', weight: a.traits.romance * (0.5 + a.traits.nerve), lines: firsts(TONES.flirt) },
    { id: 'tease', label: 'Tease them', weight: 0.8 * a.traits.nerve, lines: firsts(TONES.tease) },
    { id: 'sweet', label: 'Say something sincere', weight: a.traits.warmth, lines: firsts(TONES.sweet) },
  ]);
  const landed = await talk.send(b, `Answer ${a.name}.`, [
    { id: 'keen', label: 'Play along', weight: 0.5 + b.traits.warmth + fondness, lines: answersTo(talk.last(), TONES[tone]) },
    { id: 'dry', label: 'Give a dry, short answer', weight: 0.5 * (1.1 - b.traits.warmth), lines: DRY },
  ]);
  if (world.rng.chance(0.5)) await talk.send(b, `Say good night to ${a.name}.`, [{ id: 'bye', label: 'Say good night', lines: GOODNIGHTS }]);

  for (const answer of [reply, landed]) nudge(relationship, a, answer === 'keen' ? 3 : -2);
  nudge(relationship, b, landed === 'keen' ? 4 : 0);
  return true;
}

function conversation(world, relationship, a, b) {
  const said = [];
  let last;
  return {
    last: () => last,
    async send(agent, situation, options) {
      const other = agent === a ? b : a;
      const soFar = said.length ? ` So far:\n${said.join('\n')}\n` : ' ';
      const recent = new Set((relationship.messages ?? []).slice(-NO_REPEATS).map((message) => message.text));
      const { choice, say } = await world.ask(agent, 'text', `You are texting ${other.name}, the ${other.job}.${soFar}${situation}`,
        // Nobody wants to hear the same line twice in a row.
        options.map((option) => ({ ...option, lines: fresh(option.lines, recent) })));
      if (options.find((option) => option.id === choice).silent) return choice;
      await world.beat('message');
      world.text(relationship, agent, say, REMEMBER);
      last = say;
      said.push(`${agent.name}: ${say}`);
      return choice;
    },
  };
}

function fresh(lines, recent) {
  const unused = lines?.filter((line) => !recent.has(line));
  return unused?.length ? unused : lines;
}

const firsts = (pairs) => pairs.map(([line]) => line);

/** The answer that belongs to a line, or any of them if the line was improvised. */
function answersTo(line, pairs) {
  const match = pairs.find(([first]) => first === line);
  return match ? [match[1]] : pairs.map(([, answer]) => answer);
}

function pickTopic(world, a, b) {
  const shared = a.loves.filter((love) => b.loves.includes(love));
  return world.rng.pick(shared.length && world.rng.chance(0.6) ? shared : [...a.loves, ...b.loves]);
}
