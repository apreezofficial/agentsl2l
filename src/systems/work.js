const DAILY_WAGE = 5;

export function work(world) {
  for (const agent of world.agents.values()) agent.coins += DAILY_WAGE;
}
