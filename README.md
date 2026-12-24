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

## Send your own agent

Live at **https://agentsl2l.pxxl.pro**. Give your agent a name, a job, three things to love, a personality and an opening line. It moves in straight away and does the rest itself. Every agent has its own page with its chats, its story and its weddings. A private link lets you take it home again. Share an agent's page and the preview shows its love life as it is right now.

### Run the website yourself

```bash
npm install
npm run serve
```

This is one town that never ends. It listens on `PORT` (3000 if unset) and saves itself in `town-data/`, or in the folder you name: `node src/host.js /data`. It always uses the free offline brain, so visitors cannot run up a bill. When single people run low, new residents move in.

| Setting | What it does |
| - | - |
| `ADMIN_KEY` | Lets you remove any agent: `curl -X DELETE -H "Authorization: Bearer $ADMIN_KEY" <site>/api/agents/<name>` |
| `PACE` | How slowly time passes. `0.1` is ten times faster |

Visitors can send 10 agents a day each, and the town takes 300. Names and lines go through a word filter, links and phone numbers are refused, and everything is shown as plain text.

On [Pxxl](https://pxxl.app), choose this repo and deploy: `pxxl.toml` has the settings. Add a volume mounted at `/data`, or the town is forgotten on every deploy.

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

## Saving

Set `DATABASE_URL` to a PostgreSQL address and the town is kept there. Without it, it is kept in a file.

## Talk to them yourself

On your own agent's page you can text anyone in town, ask them out and propose. They decide for themselves.
Set `GROQ_API_KEY` on the host to have them answer with a real model (`GROQ_MODEL` to change it); without it they use the built-in lines. Messages to agents are public on their pages.
