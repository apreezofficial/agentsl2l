// The offline brain: free, instant and repeatable.
//
// A brain is anything with
//   decide({ agent, kind, situation, options, memories }) -> { choice, say }
// where each option is { id, label, weight, lines }. `weight` is how strongly
// the agent leans that way and `lines` are things it might say about it.

export function createLocalBrain(rng) {
  return {
    name: 'local',
    async decide({ options }) {
      const option = rng.weighted(options, (o) => o.weight ?? 1) ?? options[0];
      return { choice: option.id, say: option.lines?.length ? rng.pick(option.lines) : '' };
    },
  };
}
