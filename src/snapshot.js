/** Everything a viewer needs to draw the town right now, as plain data. */
export function snapshot(world) {
  return {
    seed: world.seed,
    day: world.day,
    agents: [...world.agents.values()].map(({ id, name, job, loves, coins }) => ({ id, name, job, loves, coins })),
    relationships: world.relationships.map(({ ids, stage, feelings }) => ({ ids, stage, feelings: ids.map((id) => Math.round(feelings[id])) })),
    weddings: world.weddings.map(({ id, couple, status, date, plan, officiant, guests, vows }) => ({ id, couple, status, date, plan, officiant, guests, vows })),
  };
}
