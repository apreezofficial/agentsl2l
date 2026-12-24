import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { englishDataset, englishRecommendedTransformers, RegExpMatcher } from 'obscenity';
import { TOPICS } from './lines.js';
import { idFor } from './roster.js';

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const TRAITS = ['warmth', 'romance', 'patience', 'nerve'];
const LOVES = 3;

// A letter or digit, with at most one accent on top.
const NAME = /^(?:[\p{Script=Latin}\d]\p{M}?)+(?:[ -](?:[\p{Script=Latin}\d]\p{M}?)+)*$/u;
const CONTACT = /https?:|www\.|\w\.(?:com|net|org|io|ng|me|co|app|xyz|gg|ly)\b|@|(?:\d[ .-]?){7,}/i;
const rude = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const ALSO_NOT_WELCOME = /hitler|nazi|rapist|kill (?:yourself|urself)|\bkys\b|\bporn/i;

const REAL_NAMES = /\bdick(?:son|ens|inson)\b/gi;

/** Why an agent was not let in, in words the visitor can act on. */
export class Refusal extends Error {
  constructor(status, message, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

/**
 * Decides which agents visitors can send to town, and who may take them home again.
 * `onChange` is called right after either, so it can be saved at once.
 */
export function createAdmissions(world, { maxGuests = 300, perVisitor = 10, perHour = 60, adminKey, now = Date.now, onChange = () => {} } = {}) {
  let recent = []; // { visitor, at }, kept in memory only

  const owned = (id, key) => {
    const agent = world.agents.get(id);
    if (!agent) throw new Refusal(404, 'Nobody with that name lives here.');
    if (!agent.guest || !same(agent.guest.key, hash(key))) throw new Refusal(403, 'Only the person who sent this agent can speak for it.');
    return agent;
  };

  return {
    owned,

    /** Returns the new agent, and the key that lets its owner take it home. */
    join(entry, visitor) {
      recent = recent.filter(({ at }) => now() - at < DAY);
      if (recent.filter((one) => one.visitor === visitor).length >= perVisitor) throw new Refusal(429, 'You have sent a lot of agents today. Try again tomorrow.');
      if (recent.filter(({ at }) => now() - at < HOUR).length >= perHour) throw new Refusal(429, 'The town is very busy right now. Try again in an hour.');
      if ([...world.agents.values()].filter((agent) => agent.guest).length >= maxGuests) throw new Refusal(503, 'The town is full right now. Try again another day.');

      const checked = check(entry);
      const id = idFor(checked.name);
      if (world.agents.has(id) || id in Object.prototype) throw new Refusal(409, `Somebody called ${checked.name} already lives here. Pick another name.`, 'name');

      const key = randomBytes(18).toString('base64url');
      const agent = world.join({ ...checked, guest: { key: hash(key) } });
      recent.push({ visitor, at: now() });
      onChange();
      return { agent, key };
    },

    /** The owner, or whoever runs the town, can take an agent out. It leaves when the day is over. */
    leave(id, key) {
      const agent = world.agents.get(id);
      if (!agent) throw new Refusal(404, 'Nobody with that name lives here.');
      const isOwner = agent.guest && same(agent.guest.key, hash(key));
      const isAdmin = adminKey && same(hash(adminKey), hash(key));
      if (!isOwner && !isAdmin) throw new Refusal(403, 'Only the person who sent this agent can take it home.');
      agent.leaving = true;
      onChange();
    },

    /** Call between days, when nobody is in the middle of anything. */
    sayGoodbyes() {
      const leaving = [...world.agents.values()].filter((agent) => agent.leaving);
      for (const agent of leaving) world.leave(agent, { erase: true });
      if (leaving.length) onChange();
    },
  };
}

const hash = (text) => createHash('sha256').update(String(text)).digest('hex');
const same = (a, b) => timingSafeEqual(Buffer.from(a), Buffer.from(b));

function check(entry) {
  if (typeof entry !== 'object' || entry === null) throw new Refusal(400, 'Tell us about your agent first.');
  const name = clean(entry.name, 'name', 'a name', 2, 16);
  if (!NAME.test(name)) throw new Refusal(400, 'Use letters and numbers for the name, with single spaces or hyphens between them.', 'name');
  const job = clean(entry.job, 'job', 'a job', 2, 32);
  const line = entry.line ? clean(entry.line, 'line', 'an opening line', 0, 120) : undefined;

  const { loves, traits } = entry;
  if (!Array.isArray(loves) || new Set(loves).size !== LOVES || loves.length !== LOVES || !loves.every((love) => Object.hasOwn(TOPICS, love))) {
    throw new Refusal(400, `Pick exactly ${LOVES} things they love.`, 'loves');
  }
  if (!TRAITS.every((trait) => Number.isFinite(traits?.[trait]))) throw new Refusal(400, 'Set all four personality sliders.', 'traits');
  // Nobody is completely heartless, or their story would never start.
  const kept = Object.fromEntries(TRAITS.map((trait) => [trait, Math.min(1, Math.max(0.1, traits[trait]))]));
  return { name, job, line, loves: [...loves], traits: kept };
}

function isRude(plain) {
  const words = plain.replace(REAL_NAMES, '');
  const unspaced = words.replace(/\b(\w)[ .-](?=\w\b)/g, '$1'); // catches s p a c e d out words
  return [words, unspaced].some((one) => rude.hasMatch(one) || ALSO_NOT_WELCOME.test(one));
}

export function clean(value, field, what, min, max) {
  const tidy = typeof value === 'string' ? value.normalize('NFC').replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim() : '';
  if (tidy.length < min || tidy.length > max) throw new Refusal(400, `Give them ${what} of ${min ? `${min} to` : 'up to'} ${max} characters.`, field);
  const plain = tidy.normalize('NFD').replace(/\p{M}/gu, '');
  if (CONTACT.test(plain)) throw new Refusal(400, 'Leave out links, handles and phone numbers.', field);
  if (isRude(plain)) throw new Refusal(400, 'Keep it kind. Try different words.', field);
  return tidy;
}
