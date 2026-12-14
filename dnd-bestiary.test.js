import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const data = JSON.parse(readFileSync(new URL('./data/dnd-bestiary.json', import.meta.url)));
const find = (name, source) => data.monster.find(m => m.name === name && m.source === source);
test('local D&D collection includes base records, generated versions, and no unresolved copies', () => {
  assert.ok(data.monster.length >= 5060);
  assert.equal(data.monster.filter(m => m._copy).length, 0);
  assert.equal(new Set(data.monster.map(m => `${m.name.toLowerCase()}|${m.source.toLowerCase()}`)).size, data.monster.length);
  assert.ok(find('Aartuk Starhorror', 'BAM'));
  assert.ok(find('Battle Familiar (Brute)', 'AU'));
});
test('upstream copy modifications and legendary group variants are resolved', () => {
  const zariel = find('Archduke Zariel of Avernus', 'BGDIA');
  assert.match(zariel.action.find(a => a.name === 'Multiattack').entries[0], /Matalotok/);
  assert.ok(zariel.hp && zariel.str);
  const group = data.legendaryGroup.find(g => g.name === 'Shadow Dragon (Bronze Dragon)' && g.source === 'MM');
  assert.ok(group.lairActions.length && group.regionalEffects.length);
});

test('classic scripts load the local bestiary without fetch', async () => {
  const vm = await import('node:vm');
  const elements = new Map();
  function element(selector) {
    if (!elements.has(selector)) elements.set(selector, {value:'', hidden:false, textContent:'', innerHTML:'', addEventListener(){}, append(){}, after(){}, remove(){}});
    return elements.get(selector);
  }
  const buttons = ['2014','2024','mix'].map(edition => ({dataset:{edition}, addEventListener(_name, fn){this.click=fn}, setAttribute(name, value){this[name]=value}}));
  const document = {querySelector:element, querySelectorAll:selector=>selector === '[data-edition]' ? buttons : [], createElement:()=>({})};
  const context = vm.createContext({document, window:{addEventListener(){}}, location:{hash:''}, console, Set, Map});
  for (const file of ['dnd-bestiary-sources.js', 'dnd-bestiary-dates.js', 'data/dnd-bestiary.js', 'dnd-bestiary.js']) {
    vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), context, {filename:file});
  }
  assert.equal(element('#count').textContent.replace(/\D/g, ''), '5060');
  assert.match(element('#rows').innerHTML, /Aartuk/);
  assert.equal(element('#status').textContent, '');
  const dates = context.window.dndBestiarySourceDates;
  const count = mode => data.monster.filter(m => mode === 'mix' || (dates[m.source] >= '2024-09-17' ? '2024' : '2014') === mode).length;
  assert.ok(data.monster.every(m => dates[m.source]));
  assert.equal(dates.XPHB, '2024-09-17');
  for (const button of buttons) {
    button.click();
    assert.equal(Number(element('#count').textContent.replace(/\D/g, '')), count(button.dataset.edition));
    assert.equal(button['aria-pressed'], 'true');
  }
});



