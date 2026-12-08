import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatStatListBreaks } from './starfinder-stat-display.js';

test('stat list fields break at commas instead of source line wraps', () => {
 const source = 'Melee claw +12 (1d6 P), bite\n+12 (1d8 P)\nRanged rifle +9 (1d8 P), pistol +9 (1d6 F)\nMultiattack claw +6, bite +6\nGear armor,\nrifle, 1,000 rounds\nOrganization solitary, pair,\nor group (3–6)\nEnvironment any';
 assert.equal(formatStatListBreaks(source), 'Melee claw +12 (1d6 P),\nbite +12 (1d8 P)\nRanged rifle +9 (1d8 P),\npistol +9 (1d6 F)\nMultiattack claw +6, bite +6\nGear armor,\nrifle,\n1,000 rounds\nOrganization solitary,\npair,\nor group (3–6)\nEnvironment any');
});
