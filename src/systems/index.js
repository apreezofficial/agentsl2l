import { anniversaries } from './anniversaries.js';
import { ceremony } from './ceremony.js';
import { courtship } from './courtship.js';
import { planning } from './planning.js';
import { proposals } from './proposals.js';
import { work } from './work.js';

// Everything that happens in a day, in order. Each system is
// (world) => void | Promise<void>.
export const SYSTEMS = [work, anniversaries, ceremony, courtship, proposals, planning];
