import { createLocalBrain } from './brain/local.js';
import { createRng } from './rng.js';
import { createAgent, ROSTER } from './roster.js';
import { SYSTEMS } from './systems/index.js';

// A town can go on forever, so old news is let go in the end.
const REMEMBER = 3000;
const VERSION = 1;

export class World {
  #listeners = { news: new Set(), texts: new Set() };
  #relationships = new Map();

  constructor({ seed = 'love', roster = ROSTER, rng = createRng(seed), brain, systems = SYSTEMS, beat = async () => {} } = {}) {
    this.seed = seed;
    this.rng = rng;
    this.brain = brain ?? createLocalBrain(this.rng);
    this.systems = systems;
    /** Awaited between moments, so a live town can take its time. */
    this.beat = beat;
    this.day = 0;
    this.events = [];
    this.eventCount = 0;
    this.textCount = 0;
    this.arrivals = [];
    this.weddings = [];
    this.names = new Map(); // everyone who ever lived here, for old weddings
    this.agents = new Map(roster.map((entry) => {
      const agent = createAgent(entry);
      this.names.set(agent.id, agent.name);
      return [agent.id, agent];
    }));
  }

  /** Live one day. */
  async tick() {
    this.day += 1;
    for (const system of this.systems) await system(this);
  }

  /** Someone new comes to town. */
  join(entry) {
    const agent = { ...createAgent(entry), arrived: this.day };
    if (this.agents.has(agent.id)) throw new Error(`There is already a ${agent.name} in town`);
    this.agents.set(agent.id, agent);
    this.names.set(agent.id, agent.name);
    this.arrivals.push(agent);
    this.emit('arrived', [agent], `${agent.name} the ${agent.job} just moved to town. Loves ${agent.loves.join(', ')}. Single.`);
    return agent;
  }

  /**
   * Someone leaves for good. Only call this between days, or as the last thing in one.
   * With `erase`, the town also forgets everything it said about them.
   */
  leave(agent, { erase = false } = {}) {
    const { id } = agent;
    this.agents.delete(id);
    for (const [key, relationship] of this.#relationships) {
      if (relationship.ids.includes(id)) this.#relationships.delete(key);
    }
    if (erase) {
      this.names.delete(id);
      this.events = this.events.filter((event) => !event.who.includes(id) && !event.text.includes(agent.name));
      this.weddings = this.weddings.filter((wedding) => !wedding.couple.includes(id));
    }
    for (const wedding of this.weddings) {
      const upcoming = ['planning', 'booked'].includes(wedding.status);
      if (upcoming && wedding.couple.includes(id)) wedding.status = 'called_off';
      if (upcoming || erase) wedding.guests = wedding.guests.filter((guest) => guest !== id);
      if (wedding.officiant === id && (upcoming || erase)) {
        const standIn = upcoming && (wedding.guests.shift() ?? [...this.agents.keys()].find((other) => !wedding.couple.includes(other)));
        wedding.officiant = standIn || null;
      }
    }
  }

  isNeededAtAWedding(agent) {
    return this.weddings.some((w) => w.status === 'booked' && (w.officiant === agent.id || w.guests.includes(agent.id)));
  }

  /** The shared record between two agents if they have one. Never creates it. */
  findRelationship(a, b) {
    return this.#relationships.get([a.id, b.id].sort().join('+'));
  }

  /** The one shared record between two agents, created the first time it is needed. */
  relationship(a, b) {
    const ids = [a.id, b.id].sort();
    const key = ids.join('+');
    if (!this.#relationships.has(key)) {
      this.#relationships.set(key, {
        ids,
        stage: 'strangers',
        feelings: { [ids[0]]: 0, [ids[1]]: 0 },
        since: this.day,
      });
    }
    return this.#relationships.get(key);
  }

  get relationships() {
    return [...this.#relationships.values()];
  }

  setStage(relationship, stage) {
    relationship.stage = stage;
    relationship.since = this.day;
  }

  /** Let an agent make up its own mind. The answer is always one of the options. */
  async ask(agent, kind, situation, options) {
    const memories = this.events.filter((event) => event.who.includes(agent.id)).slice(-8).map((event) => `Day ${event.day}: ${event.text}`);
    const answer = await this.brain.decide({ agent, kind, situation, options, memories });
    if (!options.some((option) => option.id === answer.choice)) {
      throw new Error(`${agent.name} answered "${answer.choice}" to ${kind}, which was not an option`);
    }
    return answer;
  }

  emit(type, agents, text) {
    this.eventCount += 1;
    const event = { id: this.eventCount, day: this.day, type, who: agents.map((a) => a.id), text };
    this.events.push(event);
    if (this.events.length > REMEMBER * 1.1) this.events = this.events.slice(-REMEMBER);
    for (const listener of this.#listeners.news) listener(event);
    return event;
  }

  /** Send a private message. The two of them keep the last `remember`. */
  text(relationship, agent, text, remember) {
    this.textCount += 1;
    const message = { id: this.textCount, from: agent.id, day: this.day, text };
    relationship.messages = [...(relationship.messages ?? []), message].slice(-remember);
    for (const listener of this.#listeners.texts) listener({ ids: relationship.ids, stage: relationship.stage, ...message });
  }

  /** Listen to the 'news' or the 'texts'. Returns a function that stops listening. */
  subscribe(listener, channel = 'news') {
    this.#listeners[channel].add(listener);
    return () => this.#listeners[channel].delete(listener);
  }
  /** The whole town as plain data. `World.from` brings it back to life. */
  toJSON() {
    return {
      version: VERSION,
      seed: this.seed,
      rng: this.rng.state,
      day: this.day,
      eventCount: this.eventCount,
      textCount: this.textCount,
      events: this.events,
      names: [...this.names],
      agents: [...this.agents.values()],
      relationships: this.relationships,
      weddings: this.weddings.map(({ relationship, ...wedding }) => wedding),
    };
  }

  static from(saved, options = {}) {
    if (saved.version !== VERSION) throw new Error(`This town was saved as version ${saved.version}, but only ${VERSION} is supported`);
    const world = new World({ ...options, seed: saved.seed, roster: [], rng: createRng(saved.seed, saved.rng) });
    Object.assign(world, { day: saved.day, eventCount: saved.eventCount, textCount: saved.textCount, events: saved.events, names: new Map(saved.names) });
    for (const agent of saved.agents) world.agents.set(agent.id, agent);
    for (const relationship of saved.relationships) world.#relationships.set(relationship.ids.join('+'), relationship);
    world.weddings = saved.weddings.map((wedding) => ({ ...wedding, relationship: world.#relationships.get([...wedding.couple].sort().join('+')) }));
    return world;
  }
}
