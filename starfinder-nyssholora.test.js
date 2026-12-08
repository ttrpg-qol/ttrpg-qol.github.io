import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSourceParts } from './starfinder-statblocks.js';

test('Nyssholora abilities and shared lore remain separate', async () => {
 const read = async name => JSON.parse(await readFile(`data/starfinder-${name}.json`, 'utf8'));
 const [creatures, overrides, classes] = await Promise.all(['bestiary', 'creature-overrides', 'classes'].map(read));
 const parts = createSourceParts(overrides, classes);
 const adult = parts(creatures.find(c => c.name === 'Adult Nyssholora'));
 const juvenile = parts(creatures.find(c => c.name === 'Juvenile Nyssholora'));
 assert.equal(adult.abilities.find(a => a.name === 'Telepathy Sense').text, 'See above.');
 assert.match(juvenile.abilities.find(a => a.name === 'Telepathy Sense').text, /limited telepathy/);
 for (const entry of [adult, juvenile]) {
  assert.match(entry.lore, /Among the most feared/);
  assert.match(entry.lore, /Juvenile nyssholoras are less/);
  assert.doesNotMatch(entry.lore, /SPECIAL ABILITIES|ALIEN ARCHIVE|PHASIC SCYTHES/);
  assert.ok(entry.abilities.every(a => !/Among the most feared|ALIEN ARCHIVE/.test(a.text)));
 }
});
