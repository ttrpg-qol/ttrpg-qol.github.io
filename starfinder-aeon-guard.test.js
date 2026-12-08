import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSourceParts } from './starfinder-statblocks.js';

test('Aeon Guard stat blocks and shared lore remain separate', async () => {
 const read = async name => JSON.parse(await readFile(`data/starfinder-${name}.json`, 'utf8'));
 const [creatures, overrides, classes] = await Promise.all(['bestiary', 'creature-overrides', 'classes'].map(read));
 const parts = createSourceParts(overrides, classes);
 const guard = parts(creatures.find(c => c.name === 'Aeon Guard' && c.archive === 1));
 const specialist = parts(creatures.find(c => c.name === 'Aeon Guard Specialist' && c.archive === 1));
 assert.match(specialist.core, /HP 102/);
 assert.match(specialist.core, /Speed 40 ft\./);
 assert.match(specialist.core, /Organization solitary/);
 assert.doesNotMatch(specialist.core, /HP 48|The powerful Azlanti|ALIEN ARCHIVE/);
 assert.match(guard.core, /HP 48/);
 assert.doesNotMatch(guard.core, /HP 102|The powerful Azlanti/);
 for (const entry of [guard, specialist]) {
  assert.match(entry.lore, /The powerful Azlanti/);
  assert.match(entry.lore, /cybernetic and biotechnological augmentations/);
  assert.doesNotMatch(entry.lore, /DEFENSE|STATISTICS|ALIEN ARCHIVE|AEON GUARD ARMOR/);
 }
});
