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
  for (const file of ['dnd-bestiary-sources.js', 'dnd-bestiary-dates.js', 'data/dnd-bestiary.js', 'data/dnd-greenwold.js', 'dnd-bestiary.js']) {
    vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), context, {filename:file});
  }
  const greenwold = context.window.dndGreenwoldCreatures;
  assert.equal(greenwold.length, 86);
  assert.equal(new Set(greenwold.map(m => `${m.name.toLowerCase()}|${m.source.toLowerCase()}`)).size, greenwold.length);
  for (const name of ['Animated Shawl', 'Bewitched Shears', 'Hungry Tapestry', 'Vengeful Taxidermy', 'Annwyn', 'Arbolent']) {
    const creature = greenwold.find(m => m.name === name);
    assert.ok(creature?.lore?.length && creature.action?.length && creature.cr && creature.hp);
  }
  assert.equal(greenwold.find(m => m.name === 'Hungry Tapestry').action.find(a => a.name === 'Consume').entries[0].includes('21 (6d6) force damage'), true);
  assert.equal(greenwold.find(m => m.name === 'Arbolent').str, 24);
  const entry = name => greenwold.find(m => m.name === name);
  assert.match(entry('Bewitched Shears').trait.find(t => t.name === 'Antimagic Susceptibility').entries[0], /the shears must/);
  assert.doesNotMatch(entry('Hungry Tapestry').trait.find(t => t.name === 'Antimagic Susceptibility').entries[0], /shawl/);
  assert.doesNotMatch(entry('Vengeful Taxidermy').trait.find(t => t.name === 'Mannequin Gaze').entries[0], /terror fur|the fur/);
  assert.match(entry('Barnaclebrain Captain').action.find(a => a.name.startsWith('Assimilate')).entries[1], /painlessly\. On a failure/);
  assert.match(entry('Enlightened Barnaclebrain').trait.find(t => t.name === 'Amphibious').entries[0], /enlightened barnaclebrain/);
  assert.match(entry('Barnacle Mound').action.find(a => a.name === 'Bite').entries[0], /piercing damage/);
  assert.match(entry('Birdfolk').lore[0], /adhere to tight-knit communities/);
  assert.match(entry('Aerodom Birdfolk').action.find(a => a.name === 'Talon').entries[0], /^Melee Weapon Attack/);
  assert.match(entry('Aerodom Birdfolk').trait.find(t => t.name === 'Tempest Summoning').entries[0], /thunderhead \(p\. 142\)/);
  const ability = (creature, section, name) => entry(creature)[section].find(item => item.name.startsWith(name)).entries.join(' ');
  assert.match(ability('Caprini', 'bonus', 'Blind'), /may channel the reflective light/);
  assert.match(JSON.stringify(entry('Cryptsteed').detailNotes), /Cryptsteed Riders.*Rough Shod Run/);
  assert.match(ability('Bodden Cyclops', 'action', 'Hypno-Beam'), /a critical fail/);
  assert.doesNotMatch(ability('Dark Elf', 'action', 'Shortsword'), /range/);
  assert.ok(entry('Dark Elf Assassin').bonus.some(a => a.name === 'Apply Toxin'));
  assert.ok(!entry('Dark Elf Assassin').action.some(a => a.name === 'Apply Toxin'));
  assert.match(entry('Dark Elf Loremistress').lore.join(' '), /Loremistresses/);
  assert.match(entry('Pact Bound Dark Elf').lore.join(' '), /all that matters/);
  assert.match(ability('Dark Mistress', 'action', 'Horror Vacui'), /immune to the mistress’s Horror Vacui/);
  assert.doesNotMatch(JSON.stringify(entry('Ahmballuc')), /Ahmbullac|ahmbullac/);
  assert.match(entry('Malnuage').lore.join(' '), /fungus/);
  assert.ok(entry('Doomgazer').conditionImmune.includes('exhaustion'));
  assert.match(entry('Guisewalker').lore[0], /guisewalker/);
  assert.match(ability('Drashuuk', 'action', 'Cloudhop Stomp'), /the drashuuk throws/);
  assert.match(ability('Drepharim', 'action', 'Savior'), /not pushed or knocked prone/);
  assert.match(ability('Drowned One', 'action', 'Grasping Claw'), /drowned one can’t grapple another target/);
  assert.match(ability('Witherwood Dryad', 'reaction', 'Walking Infestation'), /DC 12 Constitution saving throw/);
  assert.ok(entry('Electrophorus').senses.includes('blindsight 20 ft.'));
  assert.match(ability('Tanglebrier Elf', 'trait', 'Fey Ancestry'), /This creature/);
  assert.match(ability('Border Ranger', 'action', 'Longbow'), /piercing damage/);
  assert.match(ability('Flamebound Soul', 'action', 'Undeath'), /use an action to end the fire/);
  assert.doesNotMatch(ability('Fishhead Gump', 'reaction', 'Fishy Goop'), /fishead/);
  assert.match(ability('Eleven Sun Gizpiel', 'action', 'Solar Rays'), /another Charisma saving throw/);
  assert.match(ability('Five Sun Gizpiel', 'action', 'Solar Rays'), /DC 14 Charisma saving throw/);
  assert.match(ability('Junkheap Golem', 'trait', 'Stench'), /Constitution saving throw/);
  assert.ok(entry('Mud Golem').trait.some(t => t.name === 'Immutable Form'));
  assert.match(ability('Haffrue', 'action', 'Multiattack'), /attacks with its claws/);
  assert.match(ability('Deep Hag', 'trait', 'Maddening Form'), /immune to the hag’s Maddening Form/);
  assert.match(ability('Harpy Queen', 'action', 'Terrifying Screech'), /until the harpy queen is incapacitated/);
  assert.doesNotMatch(ability('Hellbound Mariner', 'action', 'Firebolt'), /loading/);
  assert.ok(entry('Hobgoblin Tactician').trait.some(t => t.name === 'Martial Advantage'));
  assert.match(ability('Hobgoblin Tactician', 'action', 'Longsword'), /slashing damage/);
  assert.doesNotMatch(ability('Hobgoblin Tactician', 'action', 'Longbow'), /Hit: Melee/);
  assert.match(ability('Ichor Hulk', 'action', 'Lash Out'), /slashing damage/);
  assert.equal(entry('Kobold Trapsmith').int, 12);
  assert.doesNotMatch(entry('Kraken of the Greenwold').lore.join(' '), /Greenwald|torrents of lighting|millenia/);
  assert.doesNotMatch(ability('Kraken, Spiny Tentacle', 'trait', 'Part of the Whole'), /^Whole A/);
  assert.equal(element('#count').textContent.replace(/\D/g, ''), String(data.monster.length + greenwold.length));
  assert.match(element('#rows').innerHTML, /Aartuk/);
  assert.equal(element('#status').textContent, '');
  const dates = context.window.dndBestiarySourceDates;
  const count = mode => [...data.monster, ...greenwold].filter(m => mode === 'mix' || (m.source === 'BotG' ? '2014' : dates[m.source] >= '2024-09-17' ? '2024' : '2014') === mode).length;
  assert.ok(data.monster.every(m => dates[m.source]));
  assert.equal(dates.XPHB, '2024-09-17');
  for (const button of buttons) {
    button.click();
    assert.equal(Number(element('#count').textContent.replace(/\D/g, '')), count(button.dataset.edition));
    assert.equal(button['aria-pressed'], 'true');
  }
  buttons[0].click();
  element('#search').value = 'Greater Anchored Spirit';
  vm.runInContext('render()', context);
  assert.match(element('#rows').innerHTML, /Greater Anchored Spirit/);
  context.location.hash = '#greater%20anchored%20spirit_botg';
  vm.runInContext('render()', context);
  assert.match(element('#statblock').innerHTML, /2014 creature/);
  assert.match(element('#statblock').innerHTML, /Bestiary of the Greenwold \(BotG\), p\. 5/);
  assert.match(element('#statblock').innerHTML, /Horrifying Visage/);
  assert.match(element('#statblock').innerHTML, /role="tab"[^>]*>Lore/);
  assert.match(element('#statblock').innerHTML, /An anchored spirit is created when a necromancer/);
  assert.match(element('#statblock').innerHTML, /Bestiary of the Greenwold \(BotG\), p\. 4/);
  assert.doesNotMatch(element('#statblock').innerHTML, /View on 5e\.tools/);
  context.location.hash = '#anchored%20spirit_botg';
  vm.runInContext('render()', context);
  assert.match(element('#statblock').innerHTML, /An anchored spirit is created when a necromancer/);
  context.location.hash = '#aarakocra_mm';
  vm.runInContext('render()', context);
  assert.doesNotMatch(element('#statblock').innerHTML, /data-creature-tab/);
  buttons[1].click();
  context.location.hash = '';
  vm.runInContext('render()', context);
  assert.equal(element('#count').textContent, '0');
});



















