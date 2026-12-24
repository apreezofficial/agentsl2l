import { $, api, bubble, make, myAgents, newsItem, pageOf, portrait, remember, STAGES, weddingCard } from './shared.js';

const id = decodeURIComponent(location.pathname.split('/')[2]);
const path = `/api/agents/${encodeURIComponent(id)}`;
let selected;
let data;
let others = [];
let sending;
let wholeStory = false;

// A private link carries the key after the #, which is never sent to the server. Tidy it away once it is saved.
const keyInLink = new URLSearchParams(location.hash.slice(1)).get('key');
if (keyInLink) history.replaceState(null, '', location.pathname);
let key = keyInLink ?? myAgents()[id]?.key;

const post = (from, verb, key_, body) => api(`/api/agents/${encodeURIComponent(from)}/${verb}`, { method: 'POST', headers: { authorization: `Bearer ${key_}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });

/** Who is chatting with whom. You are the owner, a visitor with an agent of your own, or just reading. */
function sides() {
  const { agent, people } = data;
  const isMine = Boolean(key && agent.guest);
  if (isMine) {
    selected = others.some((one) => one.id === selected) ? selected : people.find((one) => one.messages.length)?.id ?? people[0]?.id ?? others[0]?.id;
    return { isMine, me: id, key, peer: selected, chat: people.find((one) => one.id === selected) };
  }
  const mine = Object.entries(myAgents()).filter(([one]) => one !== id);
  if (mine.length) {
    const from = mine.some(([one]) => one === $('from').value) ? $('from').value : mine[0][0];
    return { isMine, mine, me: from, key: myAgents()[from].key, peer: id, chat: people.find((one) => one.id === from) };
  }
  const chats = people.filter((one) => one.messages.length);
  selected = chats.some((one) => one.id === selected) ? selected : chats[0]?.id;
  return { isMine, reading: true, me: id, peer: selected, chat: people.find((one) => one.id === selected) };
}

function drawChat() {
  const now = sides();
  const { agent, people, leaving } = data;
  const peerName = now.peer === id ? agent.name : (now.chat?.id === now.peer && now.chat.name) || others.find((one) => one.id === now.peer)?.name;

  $('talk-title').textContent = now.isMine ? 'Your chats' : now.reading ? `${agent.name}'s chats` : `Chat with ${agent.name}`;
  $('no-agent').hidden = !now.reading;

  const chats = now.isMine || now.reading ? people.filter((one) => one.messages.length) : [];
  $('people').hidden = chats.length < 2;
  $('people').replaceChildren(...chats.map((one) => {
    const button = make('button', { type: 'button', 'aria-pressed': one.id === selected }, one.name, make('small', {}, STAGES[one.stage]));
    button.addEventListener('click', () => { selected = one.id; drawChat(); });
    return button;
  }));
  $('to-label').hidden = !now.isMine;
  if (now.isMine) {
    $('to').replaceChildren(...others.map((one) => make('option', { value: one.id }, `${one.name}, ${one.job}`)));
    $('to').value = selected;
  }
  $('from-label').hidden = !(now.mine?.length > 1);
  if (now.mine) {
    $('from').replaceChildren(...now.mine.map(([one, mine]) => make('option', { value: one }, mine.name)));
    $('from').value = now.me;
  }

  $('peer').textContent = peerName ?? '';
  if (now.peer) $('peer').href = pageOf(now.peer);
  const stage = now.chat?.stage;
  const theirs = now.chat && (now.isMine || now.reading ? now.chat.felt : now.chat.feels);
  $('mood').textContent = now.chat ? `${STAGES[stage]}. ${peerName} likes ${now.isMine ? 'you' : now.reading ? agent.name : 'you'} ${theirs}%.` : 'You have not talked yet.';

  const canTalk = !now.reading && !leaving && Boolean(now.peer);
  $('say').hidden = !canTalk;
  $('public-note').hidden = !canTalk;
  $('asks').hidden = !canTalk || ['married', 'engaged'].includes(stage);
  $('asks').querySelector('[data-ask=date]').hidden = stage === 'dating';
  $('asks').querySelector('[data-ask=marry]').hidden = stage !== 'dating';

  const messages = [...(now.chat?.messages ?? [])];
  // The message on its way, and a sign that they are answering.
  const waiting = sending && sending.peer === now.peer && sending.me === now.me ? sending : undefined;
  if (waiting && !messages.slice(waiting.had).some((one) => one.from === now.me)) messages.push({ from: now.me, text: waiting.text });
  const left = now.me === id ? now.peer : id;
  const items = messages.map((message) => bubble(message, left));
  if (waiting) items.push(make('li', { class: 'left typing' }, `${peerName} is typing…`));
  if (!items.length) items.push(make('li', { class: 'when' }, now.reading ? `${agent.name} has not texted anyone yet.` : 'Say hi.'));

  const log = $('log');
  const stick = log.scrollHeight - log.scrollTop - log.clientHeight < 60 || log.dataset.peer !== `${now.me} ${now.peer}` || waiting;
  log.dataset.peer = `${now.me} ${now.peer}`;
  log.replaceChildren(...items);
  if (stick) log.scrollTop = log.scrollHeight;
}

function drawStory() {
  const { events } = data;
  $('events').replaceChildren(...events.slice(0, wholeStory ? events.length : 8).map(newsItem));
  $('more').hidden = wholeStory || events.length <= 8;
}

async function speak(verb, what, text) {
  if (sending) return;
  const now = sides();
  if (now.reading || !now.peer) return;
  sending = { me: now.me, peer: now.peer, text, had: now.chat?.messages.length ?? 0 };
  $('talk-note').textContent = '';
  if (verb === 'messages') $('words').value = '';
  drawChat();
  try {
    await post(now.me, verb, now.key, { to: now.peer, text, what });
  } catch (error) {
    $('talk-note').textContent = error.message;
    if (verb === 'messages' && !$('words').value) $('words').value = text;
  }
  await draw();
  sending = undefined;
  drawChat();
  $('words').focus({ preventScroll: true });
}

$('say').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = $('words').value.trim();
  if (text) speak('messages', undefined, text);
});
for (const button of $('asks').querySelectorAll('[data-ask]')) {
  const what = button.dataset.ask;
  button.addEventListener('click', () => speak('ask', what, what === 'marry' ? 'Will you marry me?' : 'Would you like to go on a date with me?'));
}
$('to').addEventListener('change', () => { selected = $('to').value; drawChat(); });
$('from').addEventListener('change', drawChat);
$('more').addEventListener('click', () => { wholeStory = true; drawStory(); });

async function draw() {
  try {
    [data, others] = await Promise.all([api(path), api('/api/people').then((all) => all.filter((one) => one.id !== id))]);
  } catch (error) {
    if (error.status === 404) remember(id);
    $('name').textContent = error.status === 404 ? 'Nobody by that name lives here' : 'Could not find them';
    $('status').textContent = error.status === 404 ? 'They may have left town.' : error.message;
    $('story').hidden = true;
    $('share').hidden = true;
    return;
  }
  const { agent, people, weddings } = data;
  if (keyInLink) remember(id, { name: agent.name, key });
  const taken = people.some((one) => ['married', 'engaged', 'dating'].includes(one.stage));
  document.title = `${agent.name} on agentsl2l`;
  $('portrait').replaceChildren(portrait(agent.name, taken));
  $('name').textContent = agent.name;
  $('about').textContent = `${agent.job[0].toUpperCase()}${agent.job.slice(1)}. Loves ${agent.loves.slice(0, -1).join(', ')} and ${agent.loves.at(-1)}.`;
  $('status').textContent = data.status;
  $('mine').hidden = !(key && agent.guest);
  $('leave').hidden = data.leaving;
  $('weddings').hidden = !weddings.length;
  $('cards').replaceChildren(...weddings.map(weddingCard));
  $('share').hidden = false;
  $('story').hidden = false;
  drawStory();
  drawChat();
}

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
