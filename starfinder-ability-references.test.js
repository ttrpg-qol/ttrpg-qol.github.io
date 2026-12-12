import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSourceParts } from './starfinder-statblocks.js';
import { resolveLocalAbilityReference } from './starfinder-ability-references.js';

test('resolves mentor abilities from the same source text', async () => {
 const read = async name => JSON.parse(await readFile(`data/starfinder-${name}.json`, 'utf8'));
 const [creatures, overrides, classes] = await Promise.all(['bestiary', 'creature-overrides', 'classes'].map(read));
 const mentor = creatures.find(c => c.name === 'Contemplative Mentor');
 const abilities = createSourceParts(overrides, classes)(mentor).abilities;
 const text = name => resolveLocalAbilityReference(abilities.find(a => a.name === name), mentor);
 assert.match(text('Applied Knowledge'), /Once per day before\s+attempting a skill check/);
 assert.match(text('Atrophied'), /limbs are\s+practically vestigial/);
 assert.doesNotMatch(text('Atrophied'), /CONTEMPLATIVE MENTOR|See page 28/);
});

test('does not replace a reference with another reference', () => {
 const ability = {name: 'Example', text: 'See page 5.'};
 assert.equal(resolveLocalAbilityReference(ability, {mechanics: 'Example (Ex) See page 5.\nOTHER CREATURE CR 2'}), ability.text);
});
