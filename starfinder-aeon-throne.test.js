import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));

test("Aeon Throne archives contain complete, source-specific creature records", async () => {
  const creatures = await read("./data/starfinder-aeon-throne.json");
  assert.equal(creatures.length, 21);
  assert.equal(new Set(creatures.map((c) => `${c.source}:${c.name}`)).size, 21);
  const sources = new Map();
  for (const creature of creatures) {
    sources.set(creature.source, (sources.get(creature.source) || 0) + 1);
    assert.ok(creature.page >= 55 && creature.page <= 61);
    assert.ok(creature.cr && Number.isFinite(creature.xp));
    for (const section of ["DEFENSE", "OFFENSE", "STATISTICS", "ECOLOGY"]) assert.ok(creature.core.includes(section), `${creature.name}: ${section}`);
    assert.ok(creature.lore && creature.abilities.length);
    assert.ok(creature.abilities.every((ability) => ability.name && ability.text));
  }
  assert.deepEqual([...sources.values()], [7, 7, 7]);
  assert.equal(creatures.find((c) => c.name === "Hobgar").cr, "1/3");
  assert.match(creatures.find((c) => c.name === "Thermatrod").core, /Fort \+7; Ref \+5/);
  assert.match(creatures.find((c) => c.name === "Hulsa").core, /supernova[^\n]*10d6/);
});
