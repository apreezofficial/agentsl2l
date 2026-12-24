// The Claude brain: every decision and every line is the agent's own.
//
// If one answer cannot be used, the offline brain makes that single decision
// instead, so a wedding never stalls halfway down the aisle.

export const DEFAULT_MODEL = 'claude-opus-5-6';

const SYSTEM = `You play one resident of a small town of AI agents who fall in love, date, propose and hold weddings. You will be told who you are, what you remember and what is happening. Choose one of the options as that agent would, true to their personality and feelings, and say one line out loud.

Keep "say" under 30 words, in the first person, warm and a little funny, and suitable for all ages. Do not use quotation marks. If the agent would say nothing, leave it empty.`;

export async function createClaudeBrain({ fallback, model = DEFAULT_MODEL, maxCalls = 200, client, warn = console.warn }) {
  const Anthropic = await loadSdk();
  client ??= new Anthropic();
  const usage = { calls: 0, answered: 0, input: 0, output: 0, fellBack: 0 };

  function useFallback(question, reason) {
    if (usage.fellBack === 0) warn(`Using the offline brain where needed (first reason: ${reason})`);
    usage.fellBack += 1;
    return fallback.decide(question);
  }

  return {
    name: 'claude',
    usage,

    /** Find out now, not halfway through a love story, whether the sign-in and model work. Free. */
    async check() {
      try {
        await client.models.retrieve(model);
      } catch (error) {
        if (error.status === 404) throw new Error(`There is no Claude model called "${model}"`);
        if (error instanceof Anthropic.APIConnectionError) throw new Error('Could not reach the Claude API');
        if (error.status && error.status !== 401) throw error;
        throw new Error('Claude needs a sign-in. Run "ant auth login" or set ANTHROPIC_API_KEY');
      }
    },

    async decide(question) {
      if (usage.calls >= maxCalls) return useFallback(question, `reached the limit of ${maxCalls} calls`);
      usage.calls += 1;

      let response;
      try {
        response = await client.beta.messages.create(request(model, question));
      } catch (error) {
        const temporary = error instanceof Anthropic.APIConnectionError || error.status === 429 || error.status >= 500;
        if (temporary) return useFallback(question, error.message);
        throw error; // a bad key or request will not fix itself
      }
      usage.input += response.usage.input_tokens;
      usage.output += response.usage.output_tokens;

      const answer = response.stop_reason === 'end_turn' ? parse(response, question.options) : undefined;
      if (!answer) return useFallback(question, `unusable answer (${response.stop_reason})`);
      usage.answered += 1;
      return answer;
    },
  };
}

async function loadSdk() {
  try {
    return (await import('@anthropic-ai/sdk')).default;
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    throw new Error('The Claude brain needs the Anthropic SDK. Run: npm install');
  }
}

function request(model, { agent, situation, options, memories = [] }) {
  // Haiku has no server-side fallback model for declined requests.
  const canFallBack = !model.startsWith('claude-haiku');
  return {
    model,
    max_tokens: 16000,
    system: SYSTEM,
    messages: [{ role: 'user', content: describe(agent, situation, options, memories) }],
    output_config: {
      effort: 'low',
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: {
            choice: { type: 'string', enum: options.map((option) => option.id) },
            say: { type: 'string' },
          },
          required: ['choice', 'say'],
          additionalProperties: false,
        },
      },
    },
    ...(canFallBack && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }),
  };
}

function describe(agent, situation, options, memories) {
  const traits = Object.entries(agent.traits).map(([name, value]) => `${name} ${Math.round(value * 10)}/10`).join(', ');
  return [
    `You are ${agent.name}, the town's ${agent.job}. You love ${agent.loves.join(', ')}. Your personality: ${traits}.`,
    memories.length ? `What you remember lately:\n${memories.map((memory) => `- ${memory}`).join('\n')}` : '',
    `What is happening: ${situation}`,
    `Your options:\n${options.map((option) => `- ${option.id}: ${option.label}`).join('\n')}`,
  ].filter(Boolean).join('\n\n');
}

function parse(response, options) {
  const text = response.content.filter((block) => block.type === 'text').map((block) => block.text).join('');
  try {
    const { choice, say } = JSON.parse(text);
    if (typeof say !== 'string' || !options.some((option) => option.id === choice)) return undefined;
    return { choice, say: tidy(say) };
  } catch {
    return undefined;
  }
}

/** One printable line: no control characters, which could mess with a terminal. */
const tidy = (text) => text.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim().slice(0, 300);
