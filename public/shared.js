export const $ = (id) => document.getElementById(id);

// Links exist in both worlds, so the ones for drawings are written svg:a.
const SVG = new Set(['svg:a', 'svg', 'g', 'path', 'rect', 'circle', 'text', 'title']);

/** Create an element. Text is always added as text, never as HTML. */
export function make(tag, attributes = {}, ...children) {
  const element = SVG.has(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag.replace('svg:', '')) : document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children.filter((child) => child !== undefined && child !== null));
  return element;
}

export const pageOf = (id) => `/a/${encodeURIComponent(id)}`;
export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
export const STAGES = { friends: 'Friends', talking: 'In the talking stage', dating: 'Dating', engaged: 'Engaged', married: 'Married', exes: 'Exes' };

const SKINS = ['#ffb9c3', '#ffd2a8', '#ffe59a', '#c4e6b5', '#b5ddf0', '#d5c8f5', '#fffafa'];
const HATS = ['M0-20v-9m-3-2a3 3 0 1 0 6 0a3 3 0 1 0-6 0', 'M-12-20l-5-9M12-20l5-9', 'M-14-20q4-10 9-1q5-10 10-1q5-9 9 1', 'M-9-20v-6h18v6', 'M0-20q-1-8 7-10'];

/** Everyone's face follows from their name, so it is the same everywhere. */
export function face(name, inLove) {
  let hash = 7;
  for (const char of name.toLowerCase()) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  const eyes = inLove
    ? [make('path', { class: 'ink', d: 'M-13 0q4-7 8 0M5 0q4-7 8 0' })]
    : [make('circle', { class: 'eye', cx: -8, cy: -2, r: 3 }), make('circle', { class: 'eye', cx: 8, cy: -2, r: 3 })];
  return make('g', {},
    make('path', { class: 'ink', d: HATS[(hash >>> 5) % HATS.length] }),
    make('rect', { x: -24, y: -20, width: 48, height: 38, rx: 11, fill: SKINS[hash % SKINS.length], stroke: 'var(--ink)', 'stroke-width': 2 }),
    ...eyes,
    make('path', { class: 'ink', d: inLove ? 'M-6 7q6 6 12 0' : 'M-4 9h8' }));
}

export const portrait = (name, inLove) => make('svg', { class: 'face', viewBox: '-28 -36 56 58', 'aria-hidden': 'true' }, face(name, inLove));

export function bubble(message, left, isNew) {
  return make('li', { class: `${message.from === left ? 'left' : 'right'}${isNew ? ' new' : ''}` }, message.text);
}

const BIG = new Set(['talking', 'dating', 'engaged', 'married', 'anniversary', 'called_off', 'objection', 'broke_up', 'arrived']);
export const newsItem = (event) => make('li', BIG.has(event.type) ? { class: 'big' } : {}, make('span', {}, `Day ${event.day}`), make('div', {}, event.text));

export function weddingCard({ status, date, names, officiant, guests, details, vows, couple }) {
  const by = officiant ? ` by ${officiant}` : '';
  const what = {
    planning: 'Still planning',
    booked: `The wedding is on day ${date}${officiant ? `, with ${officiant} officiating` : ''}`,
    married: `Married on day ${date}${by}, in front of ${plural(guests, 'guest')}`,
    called_off: 'Called off',
  }[status];
  return make('article', { class: 'card' },
    make('div', { class: 'names' }, names.join(' and ')),
    make('p', {}, what),
    details.length ? make('p', {}, details.join('; ')) : null,
    ...(status === 'married' && vows ? couple.map((id) => make('p', { class: 'vow' }, vows[id])) : []));
}

/** Agents this browser sent, with the keys that let it take them home. */
const MINE = 'agentsl2l:mine';
export function myAgents() {
  try {
    return JSON.parse(localStorage.getItem(MINE)) ?? {};
  } catch {
    return {};
  }
}
export function remember(id, agent) {
  const mine = myAgents();
  if (agent) mine[id] = agent;
  else delete mine[id];
  try {
    localStorage.setItem(MINE, JSON.stringify(mine));
  } catch {
    // Private browsing. The private link still works.
  }
}

export async function api(path, options) {
  const response = await fetch(path, options).catch(() => {
    throw new Error('Could not reach the town. Check your connection and try again.');
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error ?? 'Something went wrong. Try again.'), { status: response.status, field: data.field });
  return data;
}
