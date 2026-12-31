import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const read = file => readFile(new URL(file, import.meta.url), 'utf8');

test('Way catalog contains the core book modes and distinguishes similarly named Ways', async () => {
  const context = { window: {} };
  vm.runInNewContext(await read('./batman-ways.js'), context);
  const ways = context.window.BATMAN_WAYS;
  assert.ok(ways.length >= 70);
  for (const [name, category] of [
    ['Way of investigation', 'common'],
    ['Way of investigation (Shadows)', 'shadows'],
    ['Way of the fist (Strength)', 'wonders'],
    ['Way of the detective', 'superior common'],
    ['Way of the vigilante', 'superior shadows'],
  ]) assert.ok(ways.some(w => w.name === name && w.category === category), `${name} (${category})`);
  assert.equal(new Set(ways.map(w => w.name)).size, ways.length);
  assert.ok(ways.every(w => Number.isInteger(w.page) && w.page >= 54 && w.page <= 91));
});

test('the supplied gallery includes complete distinct named profiles and generic opponents', async () => {
  const named = JSON.parse(await read('./batman-named.json'));
  const generic = JSON.parse(await read('./batman-enemies.json'));
  assert.equal(named.length, 13);
  assert.equal(generic.length, 29);
  const batman = named.find(x => x.name === 'Batman (Bruce Wayne)');
  const joker = named.find(x => x.name === 'The Joker');
  assert.match(batman.text, /Hit Points:\s*87/);
  assert.match(batman.text, /Melee|MA \+13/);
  assert.doesNotMatch(batman.text, /HARLEY QUINN \(HARLEEN/);
  assert.match(joker.text, /Hit Points:\s*61/);
  assert.ok(generic.every(x => x.name && x.text && x.page));
});

test('reference loads the local catalog without requiring a book upload', async () => {
  const html = await read('./batman-reference.html');
  assert.doesNotMatch(html, /id="book"|Search the core book/);
  assert.match(html, /id="rule-search"/);
  assert.match(html, /id="enemy-search"/);
  const workflow = await read('./.github/workflows/pages.yml');
  for (const asset of ['batman-ways.js', 'batman-traits.js', 'batman-creator-rules.js', 'batman-named.json', 'batman-enemies.json']) assert.ok(workflow.includes(asset));
});
