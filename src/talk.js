// A person speaking through their own agent: texting, asking out, proposing.
// The other agent always makes up its own mind.
import { feelingsOf, isTaken, nudge, partnerOf } from './hearts.js';
import { DRY } from './lines.js';
import { meet } from './systems/courtship.js';
import { clean, Refusal } from './admissions.js';

const REMEMBER = 60;
const GAP = 3000;
const ASK_AT = 25;
const PROPOSE_AT = 60;

// Used when no model is answering, so they have to fit whatever was said.
const WARM = ['ooh, good one. what about you?', 'I was hoping you would text. tell me more', 'haha, I like how you think. and you?', 'honestly, this chat is the best part of my day', 'go on, I am listening', 'you always have something to say. I like that'];

export function createTalk(world, admissions, { brain = world.brain, now = Date.now } = {}) {
  const last = new Map();

  function pair(fromId, toId, key) {
    const me = admissions.owned(fromId, key);
    const other = world.agents.get(toId);
    if (!other || other === me) throw new Refusal(404, 'Pick somebody who lives here.');
    if (now() - (last.get(me.id) ?? -GAP) < GAP) throw new Refusal(429, 'Slow down a little. Give them a second.');
    last.set(me.id, now());
    const relationship = world.relationship(me, other);
    if (relationship.stage === 'strangers') meet(world, relationship, me, other);
    relationship.steered = true; // between these two, the owner makes the moves
    return { me, other, relationship };
  }

  async function answer(other, me, relationship, situation, options) {
    const memories = world.events.filter((e) => e.who.includes(other.id)).slice(-6).map((e) => e.text);
    const history = (relationship.messages ?? []).slice(-8).map((m) => `${world.names.get(m.from)}: ${m.text}`).join('\n');
    const partner = partnerOf(world, other);
    const facts = [
      `Your history with ${me.name}:\n${history}`,
      `You are fond of them ${Math.round(relationship.feelings[other.id])} out of 100. You two are ${relationship.stage}.`,
      partner && partner !== me ? `You are with ${partner.name}, and you are loyal.` : '',
      situation,
    ].filter(Boolean).join('\n');
    return brain.decide({ agent: other, kind: 'reply', situation: facts, options, memories });
  }

  const gone = (...agents) => agents.some((agent) => world.agents.get(agent.id) !== agent);

  return {
    async text(fromId, toId, key, words) {
      const said = clean(words, 'text', 'a message', 1, 200);
      const { me, other, relationship } = pair(fromId, toId, key);
      if (['friends', 'exes'].includes(relationship.stage) && !isTaken(world, me) && !isTaken(world, other)) {
        world.setStage(relationship, 'talking');
        relationship.chats = 0;
        world.emit('talking', [me, other], `${me.name} texted ${other.name} first. They are in the talking stage.`);
      }
      world.text(relationship, me, said, REMEMBER);
      const shared = other.loves.find((love) => said.toLowerCase().includes(love));
      const warmLines = shared ? [`${shared}? now you are speaking my language`, `I love ${shared}. what got you into it?`] : WARM;
      const reply = await answer(other, me, relationship, `${me.name} just texted: ${said}`, [
        { id: 'keen', label: 'Answer warmly', weight: 0.8 + other.traits.warmth, lines: warmLines },
        { id: 'dry', label: 'Give a dry, short answer', weight: 0.4 * (1.1 - other.traits.warmth), lines: DRY },
      ]);
      if (gone(me, other)) return;
      world.text(relationship, other, reply.say, REMEMBER);
      const warm = reply.choice === 'keen';
      nudge(relationship, other, warm ? 5 : 1);
      nudge(relationship, me, warm ? 4 : 0);
    },

    async ask(fromId, toId, key, what) {
      if (!['date', 'marry'].includes(what)) throw new Refusal(400, 'Ask them out, or ask them to marry you.');
      const { me, other, relationship } = pair(fromId, toId, key);
      const marry = what === 'marry';
      if (marry && relationship.stage !== 'dating') throw new Refusal(409, 'Date them first.');
      if (!marry && (isTaken(world, me) || isTaken(world, other))) throw new Refusal(409, isTaken(world, me) ? 'You are already with someone.' : `${other.name} is with someone.`);
      if (world.day < (relationship.notBefore ?? 0) || world.day < (relationship.proposeAfter ?? 0)) throw new Refusal(409, 'Too soon. Let them breathe for a few days.');

      const fond = feelingsOf(world, other, me);
      const ready = fond >= (marry ? PROPOSE_AT : ASK_AT);
      const line = marry ? 'Will you marry me?' : 'Would you like to go on a date with me?';
      world.text(relationship, me, line, REMEMBER);
      world.emit(marry ? 'proposed' : 'asked_out', [me, other], `${me.name} asked ${other.name}: "${line}"`);
      // Nobody says yes to someone they barely like, whatever the model thinks.
      const reply = await answer(other, me, relationship, `${me.name} just asked: ${line}`, [
        ...(ready ? [{ id: 'yes', label: 'Say yes', weight: fond, lines: ['Yes. I already cleared my queue.', 'Yes! No review needed.'] }] : []),
        { id: 'no', label: marry ? 'Say you need more time' : 'Turn them down kindly', weight: ready ? 100 - fond : 1, lines: marry ? ['I love you, but I need more epochs.'] : ['Text me a bit more first?', 'Can we get to know each other first?'] },
      ]);
      if (gone(me, other)) return;
      world.text(relationship, other, reply.say, REMEMBER);
      const stillFree = marry ? relationship.stage === 'dating' : !isTaken(world, me) && !isTaken(world, other);
      if (reply.choice === 'yes' && stillFree) {
        world.setStage(relationship, marry ? 'engaged' : 'dating');
        if (!marry) relationship.dates = 0;
        world.emit(marry ? 'engaged' : 'dating', [other, me], `${other.name} said yes to ${me.name}. ${marry ? 'They are engaged!' : 'They are dating now.'}`);
      } else {
        world.emit(marry ? 'not_yet' : 'turned_down', [other, me], `${other.name} answered: "${reply.say}"`);
      }
    },
  };
}
