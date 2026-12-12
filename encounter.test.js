import { test } from 'node:test';
import assert from 'node:assert/strict';
import { XP, budget, difficulty, crValue } from './encounter-rules.js';
import { createSourceParts } from './starfinder-statblocks.js';
import { readFile } from 'node:fs/promises';
import { createResolvedSourceParts } from './starfinder-ability-references.js';
test('encounter thresholds and fractional challenge ratings match the original builder',()=>{assert.equal(XP['1/3'],135);assert.equal(crValue('1/2'),0.5);assert.equal(budget(5,-1),1200);assert.equal(difficulty(0,5),'No creatures');assert.equal(difficulty(1199,5),'Trivial');assert.equal(difficulty(1200,5),'Easy');assert.equal(difficulty(1600,5),'Average');assert.equal(difficulty(4800,5),'Epic');});
test('extracts local creature stat blocks for encounter cards',async()=>{const read=async n=>JSON.parse(await readFile(`data/starfinder-${n}.json`,'utf8'));const [bestiary,overrides,classes,adventure]=await Promise.all(['bestiary','creature-overrides','classes','pact-worlds'].map(read));const parts=createSourceParts(overrides,classes);assert.match(parts(bestiary.find(c=>c.name==='Ahav')).core,/DEFENSE/);assert.match(parts(adventure[0]).core,/DEFENSE/);});
test('encounter cards and exports receive resolved mentor abilities',async()=>{
 const read=async n=>JSON.parse(await readFile(`data/starfinder-${n}.json`,'utf8'));
 const [creatures,overrides,classes,extras]=await Promise.all(['bestiary','creature-overrides','classes','ability-reference-extras'].map(read));
 const parts=createResolvedSourceParts(createSourceParts(overrides,classes),creatures,extras);
 const mentor=creatures.find(c=>c.name==='Contemplative Mentor');
 const abilities=parts(mentor).abilities;
 assert.match(abilities.find(a=>a.name==='Applied Knowledge').text,/Once per day/);
 assert.match(abilities.find(a=>a.name==='Atrophied').text,/practically vestigial/);
 assert.doesNotMatch(encounterMarkdown({apl:5,party:4},[{creature:mentor,count:1}],parts),/See page 28/i);
});


import { obsidianUri } from './obsidian-export.js';
test('Obsidian export targets the requested note and appends clipboard content',()=>{const uri=new URL(obsidianUri('My vault & friends','Encounters/Alien #1.md'));assert.equal(uri.protocol,'obsidian:');assert.equal(uri.hostname,'new');assert.equal(uri.searchParams.get('vault'),'My vault & friends');assert.equal(uri.searchParams.get('file'),'Encounters/Alien #1.md');assert.equal(uri.searchParams.get('append'),'true');assert.equal(uri.searchParams.get('clipboard'),'true');});
import { encounterMarkdown } from './obsidian-export.js';
test('Obsidian encounter includes formatted creature sections, tables and abilities',async()=>{
 const read=async n=>JSON.parse(await readFile(`data/starfinder-${n}.json`,'utf8'));
 const [creatures,overrides,classes]=await Promise.all(['bestiary','creature-overrides','classes'].map(read));
 const creature=creatures.find(c=>c.name==='Ahav');
 const result=encounterMarkdown({apl:5,party:4},[{creature,count:2}],createSourceParts(overrides,classes));
 assert.match(result,/> \[!info\] 2 × Ahav · CR 12/);
 assert.match(result,/> #### DEFENSE/);
 assert.match(result,/> \*\*EAC\*\* 26/);
 assert.match(result,/> \| Fort \| Ref \| Will \|/);
 assert.match(result,/> \| Str \| Dex \| Con \| Int \| Wis \| Cha \|/);
 assert.match(result,/> #### SPECIAL ABILITIES/);
 assert.match(result,/> \*\*Sensor Suite\*\*/);
});
