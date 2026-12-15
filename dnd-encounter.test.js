import test from 'node:test';
import assert from 'node:assert/strict';
import { budgets, partyBudgets, difficulty, monsterXp } from './dnd-encounter-rules.js';
test('2024 budgets add mixed character levels',()=>{assert.deepEqual(partyBudgets([{level:1,count:4}]),[200,300,400]);assert.deepEqual(partyBudgets([{level:3,count:5}]),[750,1125,2000]);assert.deepEqual(partyBudgets([{level:1,count:2},{level:5,count:1}]),[600,900,1300]);assert.deepEqual(budgets[19],[6400,13200,22000]);});
test('uses unadjusted monster XP and reports boundaries',()=>{assert.equal(monsterXp({cr:'1/4'}),50);assert.equal(monsterXp({cr:{cr:'2'}}),450);assert.equal(monsterXp({cr:{cr:'0',xp:0}}),0);assert.equal(monsterXp({cr:'Unknown'}),undefined);assert.equal(difficulty(199,[200,300,400]),'Below low');assert.equal(difficulty(200,[200,300,400]),'Low');assert.equal(difficulty(300,[200,300,400]),'Moderate');assert.equal(difficulty(400,[200,300,400]),'High');assert.equal(difficulty(401,[200,300,400]),'Above high');});
