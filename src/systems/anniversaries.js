const EVERY = 30;

/** Married couples celebrate every thirty days together. */
export function anniversaries(world) {
  for (const { stage, since, ids } of world.relationships) {
    const together = world.day - since;
    if (stage !== 'married' || together === 0 || together % EVERY !== 0) continue;
    const couple = ids.map((id) => world.agents.get(id));
    world.emit('anniversary', couple, `${couple[0].name} and ${couple[1].name} celebrated ${together} days of marriage. Still no merge conflicts worth mentioning.`);
  }
}
