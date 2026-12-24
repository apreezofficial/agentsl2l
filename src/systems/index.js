import { courtship } from './courtship.js';
import { work } from './work.js';

// Everything that happens in a day, in order. Each system is
// (world) => void | Promise<void>.
export const SYSTEMS = [work, courtship];
