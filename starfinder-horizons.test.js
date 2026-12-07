import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

test("Horizons of the Vast entries retain their printed statistics", async () => {
  const creatures = JSON.parse(await readFile(new URL("./data/starfinder-horizons-of-the-vast.json", import.meta.url), "utf8"));
  assert.equal(creatures.length, 47);
  for (const creature of creatures) {
    if (!creature.tier) assert.ok(creature.core.includes("DEFENSE") && creature.core.includes("OFFENSE") && creature.core.includes("STATISTICS"), creature.name);
    assert.ok(Array.isArray(creature.abilities) && creature.lore, creature.name);
    if (creature.artwork) await access(new URL(`./${creature.artwork}`, import.meta.url));
  }
  assert.equal(creatures.find(c => c.name === "Collector Crab").xp, 3900);
});
