import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { snapshot } from './snapshot.js';

const PAGE = new URL('../public/index.html', import.meta.url);
const HISTORY = 200;

/** Serve the town to this computer only. Call `refresh()` after each day. */
export async function serve(world, port) {
  const viewers = new Set();
  const send = (viewer, name, data) => viewer.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);

  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(await readFile(PAGE));
    } else if (pathname === '/live') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      send(res, 'town', snapshot(world));
      send(res, 'history', world.events.slice(-HISTORY));
      viewers.add(res);
      res.on('close', () => viewers.delete(res));
    } else {
      res.writeHead(404).end();
    }
  });

  const stopListening = world.subscribe((event) => viewers.forEach((viewer) => send(viewer, 'happening', event)));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });

  return {
    url: `http://localhost:${server.address().port}`,
    refresh: () => viewers.forEach((viewer) => send(viewer, 'town', snapshot(world))),
    close() {
      stopListening();
      viewers.forEach((viewer) => viewer.end());
      server.close();
    },
  };
}
