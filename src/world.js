import { createLocalBrain } from './brain/local.js';
import { createRng } from './rng.js';
import { createAgent, ROSTER } from './roster.js';
import { SYSTEMS } from './systems/index.js';

export class World {
  #listeners = { news: new Set(), texts: new Set() };
  #relationships = new Map();

  constructor({ seed = 'love', roster = ROSTER, brain, systems = SYSTEMS, beat = async () => {} } = {}) {
    this.seed = seed;
    this.rng = createRng(seed);
    this.brain = brain ?? createLocalBrain(this.rng);
    this.systems = systems;
    /** Awaited between moments, so a live town can take its time. */
    this.beat = beat;
    this.day = 0;
    this.events = [];
    this.weddings = [];
    this.agents = new Map(roster.map((entry) => {
      const agent = createAgent(entry);
      return [agent.id, agent];
    }));
  }

  /** Live one day. */
  async tick() {
    this.day += 1;
    for (const system of this.systems) await system(this);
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
    const event = { id: this.events.length + 1, day: this.day, type, who: agents.map((a) => a.id), text };
    this.events.push(event);
    for (const listener of this.#listeners.news) listener(event);
    return event;
  }

  /** Send a private message. The two of them keep the last `remember`. */
  text(relationship, agent, text, remember) {
    const message = { from: agent.id, day: this.day, text };
    relationship.messages = [...(relationship.messages ?? []), message].slice(-remember);
    for (const listener of this.#listeners.texts) listener({ ids: relationship.ids, stage: relationship.stage, ...message });
  }

  /** Listen to the 'news' or the 'texts'. Returns a function that stops listening. */
  subscribe(listener, channel = 'news') {
    this.#listeners[channel].add(listener);
    return () => this.#listeners[channel].delete(listener);
  }
}
