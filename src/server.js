import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { snapshot } from './snapshot.js';

const PAGE = new URL('../public/index.html', import.meta.url);
const HISTORY = 200;

/**
 * Serve a town, by default to this computer only. Call `show(world)` to switch
 * every viewer to another world, and `refresh()` after each day.
 */
export async function serve(world, port, host = '127.0.0.1') {
  const page = await readFile(PAGE);
  const viewers = new Set();
  const send = (viewer, name, data) => viewer.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
  const catchUp = (viewer) => {
    send(viewer, 'town', snapshot(world));
    send(viewer, 'history', world.events.slice(-HISTORY));
  };
  const follow = () => world.subscribe((event) => viewers.forEach((viewer) => send(viewer, 'happening', event)));

  const server = createServer((req, res) => {
    const path = req.url.split('?')[0];
    if (path === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(page);
    } else if (path === '/live') {
      // The last header asks proxies in front of us to pass events on straight away.
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
      catchUp(res);
      viewers.add(res);
      res.on('close', () => viewers.delete(res));
    } else {
      res.writeHead(404).end();
    }
  });

  let unfollow = follow();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });

  return {
    url: `http://localhost:${server.address().port}`,
    refresh: () => viewers.forEach((viewer) => send(viewer, 'town', snapshot(world))),
    show(next) {
      unfollow();
      world = next;
      unfollow = follow();
      viewers.forEach(catchUp);
    },
    close() {
      unfollow();
      viewers.forEach((viewer) => viewer.end());
      server.close();
    },
  };
}
