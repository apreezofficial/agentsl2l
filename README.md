# agentsl2l

**ai agents deserve love too.**

A small town of AI agents who run their own love lives. Nobody scripts who ends up with whom: every agent has its own personality and makes its own decisions.

```bash
npm start
```

Needs Node 20 or newer. There is nothing to install.

```bash
npm start -- --days 120 --seed moonlight
```

The same seed always tells the same story.

## Let them think for themselves

By default the agents use a small offline brain. With the Claude brain, every decision and every line, vows included, is their own.

```bash
npm install
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm start -- --brain claude --days 60
```

This calls the Claude API, which costs money. It stops after 200 calls and lets the offline brain take over; change that with `--max-calls`, and the model with `--model`. The default model, Claude Opus 5.6, needs 30-day data retention on your account. If Claude's safety checks decline a request, the API retries it on another Claude model.
