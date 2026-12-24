// Questions about who feels what for whom.

export const COMMITTED = ['dating', 'engaged', 'married'];

export function partnerOf(world, agent) {
  const relationship = world.relationships.find((r) => COMMITTED.includes(r.stage) && r.ids.includes(agent.id));
  if (!relationship) return undefined;
  return world.agents.get(relationship.ids.find((id) => id !== agent.id));
}

export const isTaken = (world, agent) => partnerOf(world, agent) !== undefined;

export const feelingsOf = (world, agent, other) => world.findRelationship(agent, other)?.feelings[agent.id] ?? 0;

/** Move an agent's feelings, keeping them between 0 and 100. */
export function nudge(relationship, agent, amount) {
  relationship.feelings[agent.id] = Math.min(100, Math.max(0, relationship.feelings[agent.id] + amount));
}
