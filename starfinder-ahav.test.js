import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSourceParts } from './starfinder-statblocks.js';

test('Ahav separates its loadouts and Sensor Suite from lore', async () => {
 const read = async name => JSON.parse(await readFile(`data/starfinder-${name}.json`, 'utf8'));
 const [creatures, overrides, classes] = await Promise.all(['bestiary', 'creature-overrides', 'classes'].map(read));
 const entry = createSourceParts(overrides, classes)(creatures.find(c => c.name === 'Ahav' && c.archive === 1));
 const model = entry.abilities.find(a => a.name === 'MODEL').text;
 const sensor = entry.abilities.find(a => a.name === 'Sensor Suite').text;
 for (const loadout of ['Advanced Maneuverability', 'Autoloader', 'Camouflage Plating', 'Harrying Arms', 'Ram']) assert.match(model, new RegExp(loadout));
 assert.match(sensor, /blindsight\s*\(thought\)/);
 assert.doesNotMatch(sensor, /Military marvels|ALIEN ARCHIVE/);
 assert.match(entry.lore, /Military marvels of advanced weaponry/);
 assert.match(entry.lore, /inert metal and circuitry/);
 assert.doesNotMatch(entry.lore, /Sensor Suite \(Ex\)|Camouflage Plating:/);
});
