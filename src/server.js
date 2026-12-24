import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { profile } from './profile.js';
import { snapshot } from './snapshot.js';

const PUBLIC = new URL('../public/', import.meta.url);
const FILES = {
  '/': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/shared.js': ['shared.js', 'text/javascript'],
  '/town.js': ['town.js', 'text/javascript'],
  '/agent.js': ['agent.js', 'text/javascript'],
  '/join': ['join.html', 'text/html'],
  '/join.js': ['join.js', 'text/javascript'],
};
const HEADERS = {
  'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};
const AGENT_PAGE = ['agent.html', 'text/html'];
const MAX_BODY = 4096;
const HISTORY = 200;
const CHATS = 6;
const MAX_VIEWERS = 2000;
const REDRAW_AFTER = 1000;
const PING_EVERY = 25_000;

/**
 * Serve the town, by default to this computer only. Viewers see everything as it happens.
 * With `admissions`, they can also send their own agents.
 */
export async function serve(world, port, { host = '127.0.0.1', admissions } = {}) {
  const read = async ([name, type]) => ({ type, body: await readFile(new URL(name, PUBLIC)) });
  const files = new Map(await Promise.all(Object.entries(FILES).map(async ([path, file]) => [path, await read(file)])));
  const agentPage = await read(AGENT_PAGE);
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
    const route = `${req.method} ${path}`;
    if (req.method === 'GET' && files.has(path)) return sendFile(res, files.get(path));
    if (route === 'GET /live') return watch(res);
    if (route === 'POST /api/agents' && admissions) {
      const visitor = visitorOf(req);
      const { agent, key } = admissions.join(await readJson(req), visitor.address);
      console.log(`${agent.name} was sent by a visitor, told apart by ${visitor.from}.`);
      return sendJson(res, 201, { id: agent.id, name: agent.name, key });
    }

    const [, page, api] = path.match(/^\/(?:a\/([^/]+)|api\/agents\/([^/]+))$/) ?? [];
    const id = decode(page ?? api);
    if (req.method === 'GET' && page) {
      // The page itself explains when nobody by that name lives here.
      return sendFile(res, agentPage);
    }
    if (req.method === 'GET' && api) {
      const found = profile(world, id);
      return found ? sendJson(res, 200, { ...found, leaving: Boolean(admissions?.isLeaving(id)) }) : sendJson(res, 404, { error: 'Nobody with that name lives here.' });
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
