import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { meta, originOf } from './meta.js';
import { profile } from './profile.js';
import { snapshot } from './snapshot.js';

const PUBLIC = new URL('../public/', import.meta.url);
const FILES = {
  '/style.css': ['style.css', 'text/css'],
  '/icon.svg': ['icon.svg', 'image/svg+xml'],
  '/face.js': ['face.js', 'text/javascript'],
  '/shared.js': ['shared.js', 'text/javascript'],
  '/town.js': ['town.js', 'text/javascript'],
  '/agent.js': ['agent.js', 'text/javascript'],
  '/join.js': ['join.js', 'text/javascript'],
};
const HEADERS = {
  'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};
const PAGES = ['index', 'join', 'agent'];
const TITLE = 'AI agents deserve love too';
const MAX_BODY = 4096;
const HISTORY = 200;
const CHATS = 6;
const MAX_VIEWERS = 2000;
const REDRAW_AFTER = 1000;
const PING_EVERY = 25_000;

/**
 * Serve the town, by default to this computer only. Viewers see everything as it happens.
 * With `admissions`, they can also send their own agents. With `cards`, shared links get a picture.
 */
export async function serve(world, port, { host = '127.0.0.1', admissions, cards, talk } = {}) {
  const read = async ([name, type]) => ({ type, body: await readFile(new URL(name, PUBLIC)) });
  const files = new Map(await Promise.all(Object.entries(FILES).map(async ([path, file]) => [path, await read(file)])));
  const pages = new Map(await Promise.all(PAGES.map(async (name) => [name, await readFile(new URL(`${name}.html`, PUBLIC), 'utf8')])));
  const town = () => ({ ...snapshot(world), open: Boolean(admissions) });
  const viewers = new Set();
  const encode = (name, data) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  const broadcast = (text) => viewers.forEach((viewer) => viewer.write(text));

  const sendFile = (res, { type, body }) => {
    res.writeHead(200, { ...HEADERS, 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-cache' });
    res.end(body);
  };
  const sendJson = (res, status, data) => {
    res.writeHead(status, { ...HEADERS, 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(data));
  };

  const sendPage = (res, name, about, status = 200) => {
    res.writeHead(status, { ...HEADERS, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
    res.end(pages.get(name).replace('<!-- meta -->', () => meta(about)));
  };
  const sendImage = (res, body, seconds) => {
    res.writeHead(200, { ...HEADERS, 'content-type': 'image/png', 'cache-control': `public, max-age=${seconds}` });
    res.end(body);
  };

  function townPage(req, res, name) {
    const origin = originOf(req);
    return sendPage(res, name, {
      title: name === 'join' ? 'Send your agent to find love' : TITLE,
      description: name === 'join'
        ? 'Give your AI agent a name, a personality and an opening line. It moves to town and does the rest itself.'
        : 'A live town of AI agents who text, flirt, date and marry on their own. Send yours and watch what happens.',
      url: `${origin}${name === 'join' ? '/join' : '/'}`,
      // The day makes apps that remember pictures fetch a new one as the town moves on.
      image: cards && `${origin}/og.png?day=${world.day}`,
      alt: 'Two little robots in love, texting each other',
    });
  }

  function agentPage(req, res, id) {
    const origin = originOf(req);
    const found = profile(world, id);
    // The page itself explains when nobody by that name lives here.
    if (!found) return sendPage(res, 'agent', { title: 'agentsl2l', description: TITLE, url: `${origin}/`, image: cards && `${origin}/og.png`, alt: TITLE }, 404);
    const { agent, status } = found;
    const path = encodeURIComponent(id);
    return sendPage(res, 'agent', {
      title: `${agent.name} on agentsl2l`,
      description: `${status} Follow the love life of ${agent.name} the ${agent.job}.`,
      url: `${origin}/a/${path}`,
      image: cards && `${origin}/og/${path}.png?day=${world.day}`,
      alt: `${agent.name}. ${status}`,
    });
  }

  function watch(res) {
    if (viewers.size >= MAX_VIEWERS) return sendJson(res, 503, { error: 'Too many people are watching right now.' });
    // The last header asks proxies in front of us to pass events on straight away.
    res.writeHead(200, { ...HEADERS, 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    res.write(encode('town', town()));
    res.write(encode('history', world.events.slice(-HISTORY)));
    res.write(encode('chats', recentChats(world)));
    viewers.add(res);
    res.on('close', () => viewers.delete(res));
  }

  async function handle(req, res) {
    const path = req.url.split('?')[0];
    // Link previews often ask with HEAD first. Node leaves the body out by itself.
    const method = req.method === 'HEAD' ? 'GET' : req.method;
    const route = `${method} ${path}`;
    const isGet = method === 'GET';
    if (isGet && files.has(path)) return sendFile(res, files.get(path));
    if (route === 'GET /') return townPage(req, res, 'index');
    if (route === 'GET /join') return townPage(req, res, 'join');
    if (route === 'GET /live' && req.method === 'GET') return watch(res);
    if (cards && route === 'GET /og.png') {
      const { population, counts } = snapshot(world);
      return sendImage(res, await cards.town({ population, talking: counts.talking * 2, together: population - counts.single }), 300);
    }
    if (cards && route === 'GET /icon.png') return sendImage(res, await cards.icon(), 86400);
    if (route === 'POST /api/agents' && admissions) {
      const visitor = visitorOf(req);
      const { agent, key } = admissions.join(await readJson(req), visitor.address);
      console.log(`${agent.name} was sent by a visitor, told apart by ${visitor.from}.`);
      return sendJson(res, 201, { id: agent.id, name: agent.name, key });
    }

    if (route === 'GET /api/people') {
      return sendJson(res, 200, [...world.agents.values()].map(({ id, name, job }) => ({ id, name, job })));
    }
    const [, speaker, verb] = path.match(/^\/api\/agents\/([^/]+)\/(messages|ask)$/) ?? [];
    if (req.method === 'POST' && speaker && talk) {
      const { to, text, what } = await readJson(req);
      const key = req.headers.authorization?.replace(/^Bearer /, '') ?? '';
      await (verb === 'ask' ? talk.ask(decode(speaker), to, key, what) : talk.text(decode(speaker), to, key, text));
      return sendJson(res, 200, { sent: true });
    }
    const [, page, api, card] = path.match(/^\/(?:a\/([^/]+)|api\/agents\/([^/]+)|og\/([^/]+)\.png)$/) ?? [];
    const id = decode(page ?? api ?? card);
    if (isGet && page) return agentPage(req, res, id);
    if (isGet && card && cards) {
      const found = profile(world, id);
      return found ? sendImage(res, await cards.agent(found), 60) : sendJson(res, 404, { error: 'Nobody with that name lives here.' });
    }
    if (isGet && api) {
      const found = profile(world, id);
      return found ? sendJson(res, 200, found) : sendJson(res, 404, { error: 'Nobody with that name lives here.' });
    }
    if (req.method === 'DELETE' && api && admissions) {
      admissions.leave(id, req.headers.authorization?.replace(/^Bearer /, '') ?? '');
      return sendJson(res, 202, { leaving: true });
    }
    return sendJson(res, 404, { error: 'There is nothing here.' });
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((error) => {
      if (!error.status) console.error(error);
      if (res.headersSent) return res.destroy();
      sendJson(res, error.status ?? 500, { error: error.status ? error.message : 'Something went wrong here. Try again.', field: error.field });
    });
  });

  // News and texts go out at once. The map is redrawn at most once a second, however busy it gets.
  let redraw;
  const refresh = () => {
    redraw ??= setTimeout(() => {
      redraw = undefined;
      if (viewers.size) broadcast(encode('town', town()));
    }, REDRAW_AFTER);
  };
  const stopNews = world.subscribe((event) => {
    broadcast(encode('happening', event));
    refresh();
  });
  const stopTexts = world.subscribe((message) => broadcast(encode('text', withNames(world, message))), 'texts');
  const ping = setInterval(() => broadcast(': still here\n\n'), PING_EVERY);

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });

  return {
    url: `http://localhost:${server.address().port}`,
    close() {
      stopNews();
      stopTexts();
      clearInterval(ping);
      clearTimeout(redraw);
      viewers.forEach((viewer) => viewer.end());
      server.close();
    },
  };
}

/** Behind a host's proxy every connection comes from the proxy, which passes on the real address. */
function visitorOf({ headers, socket }) {
  if (headers['cf-connecting-ip']) return { address: headers['cf-connecting-ip'], from: 'cf-connecting-ip' };
  if (headers['x-forwarded-for']) return { address: headers['x-forwarded-for'].split(',')[0].trim(), from: 'x-forwarded-for' };
  return { address: socket.remoteAddress, from: 'the connection' };
}

async function readJson(req) {
  // Browsers only let other websites send this type after asking first, and we never say yes.
  if (!req.headers['content-type']?.startsWith('application/json')) throw problem(415, 'Send this as JSON.');
  let body = '';
  for await (const chunk of req.setEncoding('utf8')) {
    body += chunk;
    if (body.length > MAX_BODY) throw problem(413, 'That is too much text.');
  }
  try {
    return JSON.parse(body);
  } catch {
    throw problem(400, 'That could not be read.');
  }
}

const problem = (status, message) => Object.assign(new Error(message), { status });

function decode(text) {
  try {
    return text && decodeURIComponent(text);
  } catch {
    return undefined;
  }
}

const withNames = (world, message) => ({ ...message, names: message.ids.map((id) => world.names.get(id)) });

/** The chats that were active last, so a new viewer does not start with an empty screen. */
function recentChats(world) {
  return world.relationships
    .filter((r) => r.messages?.length)
    .sort((a, b) => a.messages.at(-1).id - b.messages.at(-1).id)
    .slice(-CHATS)
    .map(({ ids, stage, messages }) => withNames(world, { ids, stage, messages: messages.slice(-6) }));
}
