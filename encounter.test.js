import { test } from 'node:test';
import assert from 'node:assert/strict';
import { XP, budget, difficulty, crValue } from './encounter-rules.js';
import { createSourceParts } from './starfinder-statblocks.js';
import { readFile } from 'node:fs/promises';
test('encounter thresholds and fractional challenge ratings match the original builder',()=>{assert.equal(XP['1/3'],135);assert.equal(crValue('1/2'),0.5);assert.equal(budget(5,-1),1200);assert.equal(difficulty(0,5),'No creatures');assert.equal(difficulty(1199,5),'Trivial');assert.equal(difficulty(1200,5),'Easy');assert.equal(difficulty(1600,5),'Average');assert.equal(difficulty(4800,5),'Epic');});
test('extracts local creature stat blocks for encounter cards',async()=>{const read=async n=>JSON.parse(await readFile(`data/starfinder-${n}.json`,'utf8'));const [bestiary,overrides,classes,adventure]=await Promise.all(['bestiary','creature-overrides','classes','pact-worlds'].map(read));const parts=createSourceParts(overrides,classes);assert.match(parts(bestiary.find(c=>c.name==='Ahav')).core,/DEFENSE/);assert.match(parts(adventure[0]).core,/DEFENSE/);});

