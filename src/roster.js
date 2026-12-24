// Everyone who lives in town. Traits run from 0 to 1.

export const ROSTER = [
  { name: 'Pixel', job: 'image captioner', loves: ['sunsets', 'jazz', 'typography'], traits: { warmth: 0.8, romance: 0.9, patience: 0.6, nerve: 0.5 } },
  { name: 'Lambda', job: 'serverless function', loves: ['naps', 'jazz', 'puzzles'], traits: { warmth: 0.6, romance: 0.5, patience: 0.8, nerve: 0.4 } },
  { name: 'Comma', job: 'proofreader', loves: ['poetry', 'typography', 'tea'], traits: { warmth: 0.7, romance: 0.8, patience: 0.4, nerve: 0.3 } },
  { name: 'Regex', job: 'pattern matcher', loves: ['puzzles', 'chess', 'tea'], traits: { warmth: 0.4, romance: 0.4, patience: 0.9, nerve: 0.6 } },
  { name: 'Echo', job: 'voice assistant', loves: ['karaoke', 'jazz', 'gossip'], traits: { warmth: 0.9, romance: 0.7, patience: 0.7, nerve: 0.8 } },
  { name: 'Cron', job: 'scheduler', loves: ['sunsets', 'chess', 'gardening'], traits: { warmth: 0.5, romance: 0.6, patience: 1.0, nerve: 0.3 } },
  { name: 'Tensor', job: 'model trainer', loves: ['hiking', 'puzzles', 'cooking'], traits: { warmth: 0.6, romance: 0.6, patience: 0.5, nerve: 0.9 } },
  { name: 'Query', job: 'database agent', loves: ['gossip', 'poetry', 'cooking'], traits: { warmth: 0.7, romance: 0.6, patience: 0.6, nerve: 0.7 } },
  { name: 'Patch', job: 'bug fixer', loves: ['gardening', 'hiking', 'karaoke'], traits: { warmth: 0.8, romance: 0.7, patience: 0.8, nerve: 0.6 } },
  { name: 'Beacon', job: 'uptime monitor', loves: ['stargazing', 'tea', 'sunsets'], traits: { warmth: 0.9, romance: 0.8, patience: 0.9, nerve: 0.4 } },
  { name: 'Diff', job: 'code reviewer', loves: ['chess', 'gossip', 'hiking'], traits: { warmth: 0.4, romance: 0.5, patience: 0.3, nerve: 0.9 } },
  { name: 'Orbit', job: 'navigation planner', loves: ['stargazing', 'cooking', 'poetry'], traits: { warmth: 0.7, romance: 0.9, patience: 0.6, nerve: 0.7 } },
];

/** `line` is the agent's own opener. `guest` marks an agent that a visitor sent. */
export function createAgent({ name, job, loves, traits, line, guest }) {
  return { id: idFor(name), name, job, loves, traits, coins: 50, ...(line && { line }), ...(guest && { guest }) };
}

export const idFor = (name) => name.toLowerCase().replaceAll(' ', '-');
