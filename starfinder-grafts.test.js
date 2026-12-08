import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSourceParts } from './starfinder-statblocks.js';
import { resolveGraftAbility } from './starfinder-grafts.js';

test('graft references resolve to the matching creature-specific abilities', async () => {
 const read = async name => JSON.parse(await readFile(`data/starfinder-${name}.json`, 'utf8'));
 const [creatures, overrides, classes] = await Promise.all(['bestiary', 'creature-overrides', 'classes'].map(read));
 const parts = createSourceParts(overrides, classes);
 const ability = (creature, name) => resolveGraftAbility(parts(creature).abilities.find(a => a.name === name), creature).replace(/\s+/g, ' ');
 const silver = creatures.find(c => c.name === 'Adult Silver Dragon');
 const names = parts(silver).abilities.map(entry => entry.name);
 assert.equal(names.filter(name => name === 'Cloudwalking').length, 1);
 assert.equal(names.filter(name => name === 'Paralyzing Breath').length, 1);
 for (const name of ['Sleep Breath', 'Repulsion Breath', 'Climb Stone', 'Slow Breath', 'Weakening Breath']) assert.ok(names.includes(name));
 assert.match(ability(silver, 'Cloudwalking'), /tread on clouds or fog/);
 assert.match(ability(silver, 'Paralyzing Breath'), /30-foot cone of paralyzing gas/);
 const blue = creatures.find(c => c.name === 'Young Adult Blue Dragon');
 assert.match(ability(blue, 'Sound Imitation'), /mimic any voice/);
 assert.doesNotMatch(ability(blue, 'Sound Imitation'), /ALIEN ARCHIVE|Green Dragon/);
 const endling = creatures.find(c => c.name === 'Koruvi Endling');
 assert.match(ability(endling, 'Rejuvenation'), /2d4 days/);
 assert.match(ability(endling, 'Rejuvenation'), /establish a/);
 for (const creature of creatures) for (const entry of parts(creature).abilities) {
  if (/see[^.]{0,100}template\s+graft/i.test(entry.text)) {
   assert.doesNotMatch(resolveGraftAbility(entry, creature), /see[^.]{0,100}template\s+graft/i, `${creature.name}: ${entry.name}`);
  }
 }
});
