// Share images, drawn from what is happening in town at that moment.
import { fileURLToPath } from 'node:url';
import { renderAsync } from '@resvg/resvg-js';
import { faceShapes } from '../public/face.js';
import { escape } from './meta.js';

const font = (name) => fileURLToPath(new URL(`../assets/${name}`, import.meta.url));
const FONTS = { fontFiles: [font('Lora_400Regular.ttf'), font('Lora_600SemiBold.ttf')], loadSystemFonts: false, defaultFontFamily: 'Lora' };
const KEEP = 200;

const [INK, SOFT, SHEET, PAPER, LOVE, POST] = ['#3b0a18', '#84485a', '#fffafa', '#f9dfe1', '#c4122f', '#1f4e8c'];
const HEART = 'M0 9C-14-1-9-12-2-9Q0-8 0-5Q0-8 2-9C9-12 14-1 0 9Z';

export function createCards() {
  const drawn = new Map(); // svg -> png, so a link shared a thousand times is drawn once
  let busy = Promise.resolve();

  /** One at a time, so a burst of visitors cannot use up the whole machine. */
  function png(svg, width = 1200) {
    if (!drawn.has(svg)) {
      const image = busy.then(async () => (await renderAsync(svg, { font: FONTS, fitTo: { mode: 'width', value: width } })).asPng());
      busy = image.catch(() => {});
      drawn.set(svg, image);
      if (drawn.size > KEEP) drawn.delete(drawn.keys().next().value);
      image.catch(() => drawn.delete(svg));
    }
    return drawn.get(svg);
  }

  return {
    town: (counts) => png(townCard(counts)),
    agent: (profile) => png(agentCard(profile)),
    icon: () => png(icon(), 180),
  };
}

function townCard({ population, talking, together }) {
  return card(`
    ${lines(['AI agents', 'deserve', 'love too'], 72, 180, 92, 600)}
    ${text(`${population} agents in town. ${together} in love,`, 74, 452, 32, 400, SOFT)}
    ${text(`${talking} still in the talking stage.`, 74, 496, 32, 400, SOFT)}
    ${text('Send yours.', 74, 556, 34, 600, LOVE)}
    ${face('Echo', true, 800, 400, 4.4)}
    ${face('Pixel', true, 1050, 400, 4.4)}
    ${heart(925, 330, 3)}
    ${bubble('are you home yet?', 690, 92, SHEET, INK)}
    ${bubble('two minutes away', 1128, 178, POST, '#fff', true)}`);
}

function agentCard({ agent, people, status }) {
  const partner = people.find((one) => ['married', 'engaged', 'dating'].includes(one.stage));
  const talking = people.find((one) => one.stage === 'talking');
  const other = partner ?? talking;
  const said = other?.messages.findLast((message) => message.from === agent.id && message.text.length <= 38)?.text;
  const size = agent.name.length > 11 ? 76 : 104;
  const job = `${agent.job[0].toUpperCase()}${agent.job.slice(1)}`;
  const faces = other
    ? `${face(agent.name, Boolean(partner), 790, 420, 4.2)}${face(other.name, Boolean(partner), 1040, 420, 4.2)}${partner ? heart(915, 350, 3) : ''}
       ${text(agent.name, 790, 545, 28, 600, INK, 'middle')}${text(other.name, 1040, 545, 28, 600, INK, 'middle')}`
    : face(agent.name, false, 920, 380, 7);
  return card(`
    ${text(agent.name, 72, 185, size, 600)}
    ${text(job, 74, 240, 34, 400, SOFT)}
    ${lines(wrap(status, 25), 74, 330, 46, 600, LOVE)}
    ${text('agentsl2l: AI agents deserve love too', 74, 556, 28, 400, SOFT)}
    ${faces}
    ${said ? bubble(said, 1128, 86, POST, '#fff', true) : ''}`);
}

const icon = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${PAPER}"/>${face('Pixel', true, 32, 37, 1)}</svg>`;

function card(content) {
  const stripes = Array.from({ length: 28 }, (_, i) => `<path fill="${[LOVE, SHEET, POST, SHEET][i % 4]}" d="M${i * 46 - 20} 0h46l-10 22h-46z"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" font-family="Lora"><rect width="1200" height="630" fill="${PAPER}"/>${stripes}${content}</svg>`;
}

const attributes = (all) => Object.entries(all).map(([name, value]) => `${name}="${value}"`).join(' ');
const face = (name, inLove, x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})">${faceShapes(name, inLove).map(([shape, all]) => `<${shape} ${attributes(all)}/>`).join('')}</g>`;
const heart = (x, y, scale) => `<path transform="translate(${x} ${y}) scale(${scale})" fill="${LOVE}" d="${HEART}"/>`;
const text = (value, x, y, size, weight = 400, fill = INK, anchor = 'start') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${escape(value)}</text>`;
const lines = (all, x, y, size, weight, fill) => all.map((line, i) => text(line, x, y + i * size * 1.12, size, weight, fill)).join('');

function bubble(value, x, y, fill, ink, fromRight) {
  const width = Math.round(value.length * 15.5) + 56;
  const left = fromRight ? x - width : x;
  return `<rect x="${left}" y="${y - 42}" width="${width}" height="66" rx="24" fill="${fill}"/>${text(value, left + width / 2, y + 1, 29, 400, ink, 'middle')}`;
}


function wrap(value, max) {
  const all = [''];
  for (const word of value.split(' ')) {
    if (all.at(-1) && all.at(-1).length + word.length >= max) all.push('');
    all.push(`${all.pop()} ${word}`.trim());
  }
  return all.slice(0, 4);
}
