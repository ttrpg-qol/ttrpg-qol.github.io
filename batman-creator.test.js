import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const context={window:{}};vm.createContext(context);
for(const f of ['batman-ways.js','batman-traits.js','batman-creator-rules.js'])vm.runInContext(readFileSync(new URL(f,import.meta.url),'utf8'),context);
const {BATMAN_WAYS:ways,BATMAN_CREATOR_RULES:R}=context.window;
const attributes=['Strength','Constitution','Dexterity','Intelligence','Perception','Willpower'];
const empty=()=>({version:1,name:'Test',mode:'streets',profile:'physical',trait:'Wrestler',disadvantage1:'',disadvantage2:'',budget:16,edge:'Strength',scores:Object.fromEntries(attributes.map(a=>[a,10])),adjustments:Object.fromEntries(attributes.map(a=>[a,0])),maBase:2,raBase:0,saBase:0,ethics:{Order:1,Justice:1,Anarchy:0,Crime:0},ways:Array.from({length:7},()=>({name:'',capacities:['','','','','']})),levels:[]});
const profiles={streets:{physical:{cp:2,attack:2,edges:[0,1,2,4]}},wonders:{physical:{cp:4,attack:3,edges:[0,1,2,4]}}};
const select=(c,i,name,idx)=>{const entry=ways.find(x=>x.name===name);c.ways[i].name=name;for(const j of idx)c.ways[i].capacities[j]=entry.abilities[j].name};

test('all Ways contain five readable abilities and Wonders have an obligatory ability',()=>{for(const w of ways){assert.equal(w.abilities.length,5,w.name);for(const a of w.abilities){assert.ok(a.name&&a.description.length>20,w.name)}if(w.category==='wonders')assert.equal(w.abilities.filter(a=>a.mandatory).length,1,w.name)}});
test('profile slots filter choices and initial capacities cost one point',()=>{const c=empty();assert.equal(R.slotRules(c).length,3);assert.ok(R.eligible(c,R.lookup('Way of danger'),0));assert.equal(R.eligible(c,R.lookup('Way of the arts'),0),false);select(c,0,'Way of the melee',[0,1]);assert.equal(R.spent(c),2)});
test('level-one Wonder requires its obligatory power and applies its characteristic point',()=>{const c=empty();c.mode='wonders';c.budget=20;c.maBase=3;select(c,0,'Way of the fist (Strength)',[1]);assert.ok(R.validate(c,profiles).some(x=>x.message.includes('obligatory')));select(c,0,'Way of the fist (Strength)',[0]);c.ways[0].capacities[1]='';assert.equal(R.wonderBonus(c,'Strength'),1);assert.equal(R.spent(c),2)});
test('validation catches invalid character choices, ability order and overbudget',()=>{const c=empty();c.name='';c.trait='';select(c,0,'Way of the melee',[1]);const messages=R.validate(c,profiles).map(x=>x.message).join(' ');assert.match(messages,/Enter a name/);assert.match(messages,/Choose a Trait/);assert.match(messages,/level order/);c.ways[0].capacities[0]=R.lookup('Way of the melee').abilities[0].name;c.ways[1].name='Way of danger';c.ways[2].name='Way of survival';c.ethics.Order=5;assert.match(R.validate(c,profiles).map(x=>x.message).join(' '),/exactly 2 starting Ethics/)});
test('superior Way requirements are based on the character rather than a blanket confirmation',()=>{const c=empty();const entry=R.lookup('Way of the protector');assert.equal(R.prerequisite(c,entry).met,false);c.levels=[{},{},{}];assert.equal(R.prerequisite(c,entry).met,true)});

test('chosen abilities apply fixed and chosen characteristic improvements',()=>{
 const c=empty();select(c,0,'Way of the vigilante',[0]);assert.equal(R.characteristicBonus(c,'Perception'),2);assert.ok(R.characteristicEdges(c).includes('Perception'));
 c.ways[0]={name:'Way of martial arts',capacities:[]};select(c,0,'Way of martial arts',[0,1,2,3,4]);c.ways[0].statChoices={4:['Strength','Willpower']};assert.equal(R.characteristicBonus(c,'Strength'),2);assert.equal(R.characteristicBonus(c,'Willpower'),2);
});
test('Champion’s obligatory power applies its level to all three physical characteristics',()=>{
 const c=empty();c.mode='wonders';select(c,0,'Way of the champion (Constitution)',[0]);assert.equal(R.characteristicBonus(c,'Strength'),1);assert.equal(R.characteristicBonus(c,'Dexterity'),1);assert.equal(R.characteristicBonus(c,'Constitution'),2);
});
test('legacy custom ability text is preserved but reported for review',()=>{
 const c=empty();select(c,0,'Way of the melee',[]);c.ways[0].capacities[0]='Old custom text';assert.match(R.validate(c,profiles).map(x=>x.message).join(' '),/not a recognized selection/);assert.equal(c.ways[0].capacities[0],'Old custom text');
});

test('specific abilities require the associated character choices',()=>{
 const c=empty();select(c,0,'Way of the melee',[0,1]);let issues=R.validate(c,profiles).map(x=>x.message).join(' ');assert.match(issues,/favorite melee weapon/);c.ways[0].abilityNotes={1:'Baton'};issues=R.validate(c,profiles).map(x=>x.message).join(' ');assert.doesNotMatch(issues,/favorite melee weapon/);
});
test('Versatile rejects silver and self-reference, then accepts a suitable borrowed Way',()=>{
 const c=empty();c.profile='flexible';select(c,0,'Way of the jack of all trades',[0]);const data={streets:{flexible:{cp:2,attack:2,edges:[0,1,2,4]}}};c.ways[0].jackWay='Way of the jack of all trades';assert.match(R.validate(c,data).map(x=>x.message).join(' '),/choose another common Way/);c.ways[0].jackWay='Way of danger';assert.doesNotMatch(R.validate(c,data).map(x=>x.message).join(' '),/choose another common Way/);
});
