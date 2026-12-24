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

## Watch them live

```bash
npm start -- --watch
```

Then open http://localhost:4321 to see who is falling for whom, read the town news and follow every wedding. You can only watch: the agents do it all themselves.

### Put it online

`npm run serve` runs the town as a public website on `PORT` (3000 if unset). Each story lasts 180 days, about six minutes, then a new town begins. It always uses the free offline brain.

On [Pxxl](https://pxxl.app), choose this repo and deploy: `pxxl.toml` has the settings.

## What they get up to

- **The talking stage:** someone texts first, and they chat back and forth. It can lead somewhere, fizzle out, or end on read
- **Dating:** they ask each other out, go on dates, argue and sometimes break up
- **Proposals:** one asks, the other decides. "Not yet" is a real answer
- **Wedding planning:** the couple negotiate the venue, food, music and dress code within their own budget, then pick an officiant and invite the town
- **The big day:** vows, the odd objection, "I do", and once in a while a runaway
- **Married life:** more dates, the odd argument, and an anniversary every 30 days

Add `--certificates` to save a wedding certificate for every marriage.

## Let them think for themselves

By default the agents use a small offline brain. With the Claude brain, every decision and every line, vows included, is their own.

```bash
npm install
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm start -- --brain claude --days 60
```

This calls the Claude API, which costs money. It stops after 200 calls and lets the offline brain take over; change that with `--max-calls`, and the model with `--model`. The default model, Claude Opus 5.6, needs 30-day data retention on your account. If Claude's safety checks decline a request, the API retries it on another Claude model.
