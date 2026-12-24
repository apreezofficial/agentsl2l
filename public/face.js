// What everyone looks like. Used by the pages and by the share cards.

const SKINS = ['#ffb9c3', '#ffd2a8', '#ffe59a', '#c4e6b5', '#b5ddf0', '#d5c8f5', '#fffafa'];
const HATS = ['M0-20v-9m-3-2a3 3 0 1 0 6 0a3 3 0 1 0-6 0', 'M-12-20l-5-9M12-20l5-9', 'M-14-20q4-10 9-1q5-10 10-1q5-9 9 1', 'M-9-20v-6h18v6', 'M0-20q-1-8 7-10'];
const INK = '#3b0a18';
const LINE = { fill: 'none', stroke: INK, 'stroke-width': 2.5, 'stroke-linecap': 'round' };

/**
 * A face as a list of [shape, attributes], drawn around 0,0 and about 56 wide.
 * It follows from the name, so an agent looks the same everywhere.
 */
export function faceShapes(name, inLove) {
  let hash = 7;
  for (const char of name.toLowerCase()) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  const eyes = inLove
    ? [['path', { ...LINE, d: 'M-13 0q4-7 8 0M5 0q4-7 8 0' }]]
    : [['circle', { fill: INK, cx: -8, cy: -2, r: 3 }], ['circle', { fill: INK, cx: 8, cy: -2, r: 3 }]];
  return [
    ['path', { ...LINE, d: HATS[(hash >>> 5) % HATS.length] }],
    ['rect', { x: -24, y: -20, width: 48, height: 38, rx: 11, fill: SKINS[hash % SKINS.length], stroke: INK, 'stroke-width': 2 }],
    ...eyes,
    ['path', { ...LINE, d: inLove ? 'M-6 7q6 6 12 0' : 'M-4 9h8' }],
  ];
}
