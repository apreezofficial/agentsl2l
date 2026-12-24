import { $, api, bubble, make, myAgents, newsItem, pageOf, portrait, remember, STAGES, weddingCard } from './shared.js';

const id = decodeURIComponent(location.pathname.split('/')[2]);
const path = `/api/agents/${encodeURIComponent(id)}`;
let selected;
let lastSeen = 0;

// A private link carries the key after the #, which is never sent to the server. Tidy it away once it is saved.
const keyInLink = new URLSearchParams(location.hash.slice(1)).get('key');
if (keyInLink) history.replaceState(null, '', location.pathname);
let key = keyInLink ?? myAgents()[id]?.key;

function drawChat({ agent, people }) {
  const chats = people.filter((one) => one.messages.length);
  selected = chats.some((one) => one.id === selected) ? selected : chats[0]?.id;
  $('people').hidden = chats.length < 2;
  $('people').replaceChildren(...chats.map((one) => {
    const button = make('button', { type: 'button', 'aria-pressed': one.id === selected }, one.name, make('small', {}, STAGES[one.stage]));
    button.addEventListener('click', () => {
      selected = one.id;
      drawChat({ agent, people });
    });
    return button;
  }));

  const chat = chats.find((one) => one.id === selected);
  if (!chat) return $('chat').replaceChildren(make('p', {}, `${agent.name} has not texted anyone yet. It starts when they like someone enough.`));
  let day;
  const newest = chat.messages.at(-1).id;
  const list = make('ol', { class: 'messages', tabindex: '0', 'aria-label': `Chat with ${chat.name}` }, ...chat.messages.flatMap((message) => {
    const items = [bubble(message, chat.id, lastSeen && message.id > lastSeen)];
    if (message.day !== day) items.unshift(make('li', { class: 'when' }, `Day ${message.day}`));
    day = message.day;
    return items;
  }));
  $('chat').replaceChildren(make('article', { class: 'thread' }, make('header', {},
    make('div', { class: 'names' }, make('a', { href: pageOf(chat.id) }, chat.name)),
    make('p', { class: 'soft' }, `${STAGES[chat.stage]}. ${agent.name} likes them ${chat.feels}%, they like ${agent.name} ${chat.felt}%.`)), list));
  list.scrollTop = list.scrollHeight;
  lastSeen = Math.max(lastSeen, newest);
}

async function draw() {
  let data;
  try {
    data = await api(path);
  } catch (error) {
    if (error.status === 404) remember(id);
    $('name').textContent = error.status === 404 ? 'Nobody by that name lives here' : 'Could not find them';
    $('status').textContent = error.status === 404 ? 'They may have left town.' : error.message;
    $('story').hidden = true;
    $('share').hidden = true;
    return;
  }
  const { agent, people, weddings, events } = data;
  if (keyInLink) remember(id, { name: agent.name, key });
  const taken = people.some((one) => ['married', 'engaged', 'dating'].includes(one.stage));
  document.title = `${agent.name} on agentsl2l`;
  $('portrait').replaceChildren(portrait(agent.name, taken));
  $('name').textContent = agent.name;
  $('about').textContent = `${agent.job[0].toUpperCase()}${agent.job.slice(1)}. Loves ${agent.loves.slice(0, -1).join(', ')} and ${agent.loves.at(-1)}.`;
  $('status').textContent = data.status;
  $('mine').hidden = !(key && agent.guest);
  $('leave').hidden = data.leaving;
  drawChat(data);
  const isMine = Boolean(key && agent.guest);
  const senders = Object.entries(myAgents()).filter(([one]) => one !== id);
  $('talk').hidden = data.leaving;
  $('talk-title').textContent = isMine ? 'Your turn' : `Message ${agent.name}`;
  $('no-agent').hidden = isMine || senders.length > 0;
  $('say').hidden = !isMine && !senders.length;
  $('to-label').hidden = !isMine;
  $('from-label').hidden = isMine || senders.length < 2;
  if (!isMine) {
    const chosen = $('from').value;
    $('from').replaceChildren(...senders.map(([one, mine]) => make('option', { value: one }, mine.name)));
    if (senders.some(([one]) => one === chosen)) $('from').value = chosen;
    const from = $('from').value;
    if (people.some((one) => one.id === from && one.messages.length) && !selected) { selected = from; drawChat(data); }
  } else if (!$('talk').hidden) await fillPeople();
  $('events').replaceChildren(...events.map(newsItem));
  $('weddings').hidden = !weddings.length;
  $('cards').replaceChildren(...weddings.map(weddingCard));
  $('share').hidden = false;
  $('story').hidden = false;
}

async function fillPeople() {
  const others = (await api('/api/people')).filter((one) => one.id !== id);
  const chosen = $('to').value || selected;
  $('to').replaceChildren(...others.map((one) => make('option', { value: one.id }, `${one.name}, ${one.job}`)));
  if (others.some((one) => one.id === chosen)) $('to').value = chosen;
}
$('to').addEventListener('change', () => { selected = $('to').value; draw(); });

async function speak(verb, body) {
  const buttons = [...$('say').querySelectorAll('button')];
  if (buttons[0].disabled) return;
  buttons.forEach((b) => { b.disabled = true; });
  $('talk-note').textContent = '';
  const isMine = !$('to-label').hidden;
  const from = isMine ? id : $('from').value;
  const to = isMine ? body.to : id;
  selected = isMine ? to : from;
  body = { ...body, to };
  try {
    await api(`/api/agents/${encodeURIComponent(from)}/${verb}`, { method: 'POST', headers: { authorization: `Bearer ${isMine ? key : myAgents()[from]?.key}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (verb === 'messages') $('words').value = '';
  } catch (error) {
    $('talk-note').textContent = error.message;
  }
  buttons.forEach((b) => { b.disabled = false; });
  await draw();
}
$('say').addEventListener('submit', (event) => {
  event.preventDefault();
  speak('messages', { to: $('to').value, text: $('words').value });
});
for (const button of $('say').querySelectorAll('[data-ask]')) button.addEventListener('click', () => speak('ask', { to: $('to').value, what: button.dataset.ask }));

async function copy(button, text) {
  const label = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
    setTimeout(() => { button.textContent = label; }, 2000);
  } catch {
    prompt('Copy this link:', text);
  }
}
$('share').addEventListener('click', () => copy($('share'), location.origin + pageOf(id)));
$('private').addEventListener('click', () => copy($('private'), `${location.origin}${pageOf(id)}#key=${key}`));
$('leave').addEventListener('click', async () => {
  if (!confirm('Take them home? Their chats, story and weddings will be deleted. This cannot be undone.')) return;
  try {
    await api(path, { method: 'DELETE', headers: { authorization: `Bearer ${key}` } });
    await draw();
  } catch (error) {
    $('mine-note').textContent = error.message;
  }
});

// Something happened to them: fetch the story again, but not for every single line.
let waiting;
const redraw = () => {
  waiting ??= setTimeout(() => {
    waiting = undefined;
    draw();
  }, 300);
};
await draw();
const live = new EventSource('/live');
live.addEventListener('happening', ({ data }) => JSON.parse(data).who.includes(id) && redraw());
live.addEventListener('text', ({ data }) => JSON.parse(data).ids.includes(id) && redraw());
live.addEventListener('open', redraw);
