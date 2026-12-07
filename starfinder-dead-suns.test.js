import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

test("Dead Suns archive entries retain their statistics and artwork", async () => {
  const creatures = JSON.parse(await readFile(new URL("./data/starfinder-dead-suns.json", import.meta.url), "utf8"));
  assert.equal(creatures.length, 42);
  assert.equal(new Set(creatures.map(c => `${c.source}:${c.name}`)).size, 42);
  for (const creature of creatures) {
    assert.ok(creature.core.includes("DEFENSE") && creature.core.includes("OFFENSE") && creature.core.includes("STATISTICS"), creature.name);
    assert.ok(creature.lore && creature.artwork, creature.name);
    await access(new URL(`./${creature.artwork}`, import.meta.url));
  }
  assert.ok(creatures.find(c => c.name === "Vampire, Jiang-Shi").abilities.some(a => a.name === "Prayer Scroll (Su)"));
  assert.ok(creatures.find(c => c.name === "Writher Swarm").abilities.some(a => a.name === "Writher Infestation"));
});
