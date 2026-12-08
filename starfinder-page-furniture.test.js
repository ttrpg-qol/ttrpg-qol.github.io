import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSourceParts } from './starfinder-statblocks.js';

test('archive stat blocks omit page furniture and preserve split Lucandrian statistics', async () => {
 const read = async name => JSON.parse(await readFile(`data/starfinder-${name}.json`, 'utf8'));
 const [creatures, overrides, classes] = await Promise.all(['bestiary', 'creature-overrides', 'classes'].map(read));
 const parts = createSourceParts(overrides, classes);
 const byName = name => parts(creatures.find(c => c.name === name));
 const albedo = byName('Albedo Lucandrian').core;
 assert.match(albedo, /tactical dueling sword/);
 assert.match(albedo, /Str \+0; Dex \+2/);
 assert.match(albedo, /coterie/);
 assert.doesNotMatch(albedo, /gravity slam|psychokinetic grip/);
 const perigean = byName('Perigean Lucandrian').core;
 assert.match(perigean, /gravity slam/);
 assert.match(perigean, /Str \+0; Dex \+4/);
 assert.doesNotMatch(perigean, /tactical dueling sword/);
 for (const creature of creatures) assert.doesNotMatch(parts(creature).core, /ALIEN\s+ARCHIVE|APPENDIX|UNIVERSAL\s+CREATURE\s+RULES/i, creature.name);
 for (const [name, before, after] of [['Contemplative Mentor','zenith laser pistol','applied knowledge'], ['Arabuk Yearling','Environment arctic','Organization solitary'], ['Gargantuan Predator','N Gargantuan animal','Init +1']]) {
  const core=byName(name).core; assert.ok(core.includes(before)); assert.ok(core.includes(after));
 }
});
