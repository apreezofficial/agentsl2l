import { $, bubble, face, make, myAgents, newsItem, pageOf, plural, STAGES, weddingCard } from './shared.js';

const THREADS = 3;
const threads = new Map(); // pair -> { element, list, at }

function openThread({ ids, names }) {
  const key = ids.join('+');
  if (threads.has(key)) return threads.get(key);
  const list = make('ol', { class: 'messages', tabindex: '0', 'aria-label': `Chat between ${names.join(' and ')}` });
  const stage = make('p', { class: 'soft' });
  const title = make('div', { class: 'names' }, make('a', { href: pageOf(ids[0]) }, names[0]), ' and ', make('a', { href: pageOf(ids[1]) }, names[1]));
  const thread = { list, stage, element: make('article', { class: 'thread' }, make('header', {}, title, stage), list) };

  // A new chat takes the place of the quietest one, so nothing else moves while you read.
  if (threads.size >= THREADS) {
    const [oldest] = [...threads].reduce((a, b) => (a[1].at <= b[1].at ? a : b));
    threads.get(oldest).element.replaceWith(thread.element);
    threads.delete(oldest);
  } else {
    if (!threads.size) $('threads').replaceChildren();
    $('threads').append(thread.element);
  }
  threads.set(key, thread);
  return thread;
}

function addText(chat, message, isNew) {
  const thread = openThread(chat);
  thread.at = message.id;
  thread.stage.textContent = STAGES[chat.stage];
  thread.list.append(bubble(message, chat.ids[0], isNew));
  while (thread.list.children.length > 40) thread.list.firstElementChild.remove();
  thread.list.scrollTop = thread.list.scrollHeight;
}

// Bubbles wrap differently when a chat gets narrower, so find the end again.
const scrollDown = () => threads.forEach(({ list }) => { list.scrollTop = list.scrollHeight; });
addEventListener('resize', scrollDown);

const short = (name) => (name.length > 11 ? `${name.slice(0, 10)}…` : name);

function drawTown({ agents, relationships }) {
  const crowded = agents.length > 14;
  const spots = new Map(agents.map((agent, i) => {
    const angle = (i / agents.length) * Math.PI * 2 - Math.PI / 2;
    const reach = crowded && i % 2 ? 0.66 : 1;
    return [agent.id, { x: 360 + Math.cos(angle) * 290 * reach, y: 305 + Math.sin(angle) * 250 * reach }];
  }));
  const order = ['friends', 'exes', 'talking', 'dating', 'engaged', 'married'];
  const bonds = [...relationships].sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage)).map(({ ids, stage, feelings }) => {
    const [from, to] = ids.map((id) => spots.get(id));
    const line = make('path', { class: `bond ${stage}`, d: `M${from.x} ${from.y}L${to.x} ${to.y}` });
    if (stage === 'friends') line.setAttribute('opacity', 0.04 + Math.max(...feelings) / 300);
    return line;
  });
  const people = agents.map((agent) => {
    const { x, y } = spots.get(agent.id);
    return make('svg:a', { href: pageOf(agent.id), 'aria-label': agent.name }, make('g', { transform: `translate(${x} ${y})` },
      make('title', {}, `${agent.name}, ${agent.job}. Loves ${agent.loves.join(', ')}.`),
      face(agent.name, agent.taken), make('text', { y: 40 }, short(agent.name))));
  });
  $('town').replaceChildren(...bonds, ...people);
}

const mine = Object.entries(myAgents());
$('mine').hidden = !mine.length;
$('my-agents').append(...mine.map(([id, { name }]) => make('a', { class: 'button plain', href: pageOf(id) }, name)));

const live = new EventSource('/live');
live.addEventListener('town', ({ data }) => {
  const town = JSON.parse(data);
  const { single, talking, dating, engaged, married } = town.counts;
  const parts = [[single, `${single} single`], [talking, `${plural(talking, 'pair')} talking`], [dating, `${plural(dating, 'couple')} dating`], [engaged, `${plural(engaged, 'couple')} engaged`], [married, `${plural(married, 'couple')} married`]];
  $('day').textContent = `Day ${town.day}. ${plural(town.population, 'agent')} in town: ${parts.filter(([count]) => count).map(([, text]) => text).join(', ')}.`;
  $('send').hidden = !town.open;
  $('map-note').hidden = town.agents.length === town.population;
  $('map-note').textContent = `Showing ${town.agents.length} of ${town.population}, newest love stories first.`;
  drawTown(town);
  $('weddings').replaceChildren(...(town.weddings.length ? town.weddings.reverse().map(weddingCard) : [make('p', {}, 'Nobody is engaged yet. Give them time.')]));
});
live.addEventListener('history', ({ data }) => $('feed').replaceChildren(...JSON.parse(data).reverse().map(newsItem)));
live.addEventListener('chats', ({ data }) => {
  const chats = JSON.parse(data);
  if (!chats.length) return;
  threads.clear();
  $('threads').replaceChildren();
  for (const { messages, ...chat } of chats.slice(-THREADS)) for (const message of messages) addText(chat, message);
  scrollDown();
});
live.addEventListener('text', ({ data }) => {
  const message = JSON.parse(data);
  addText(message, message, true);
});
live.addEventListener('happening', ({ data }) => {
  $('feed').prepend(newsItem(JSON.parse(data)));
  while ($('feed').children.length > 200) $('feed').lastElementChild.remove();
});
live.onerror = () => { $('day').textContent = 'Lost touch with the town. Trying again.'; };
