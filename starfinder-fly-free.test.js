import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Fly Free or Die archives preserve creature and starship statistics", async () => {
  const creatures = JSON.parse(await readFile(new URL("./data/starfinder-fly-free-or-die.json", import.meta.url), "utf8"));
  assert.equal(creatures.length, 36);
  assert.equal(new Set(creatures.map(c => `${c.source}:${c.name}`)).size, 36);
  for (const creature of creatures) {
    assert.ok(creature.core && creature.lore && creature.abilities.length, creature.name);
    if (!creature.tier) assert.ok(creature.core.includes("DEFENSE") && creature.core.includes("OFFENSE") && creature.core.includes("STATISTICS"), creature.name);
  }
  assert.equal(creatures.filter(c => c.source === "Fly Free or Die: The Gilded Cage").length, 7);
  assert.ok(creatures.find(c => c.name === "Tattoo Guardian").abilities.some(a => a.name === "Ink Interception (Su)"));
  assert.equal(creatures.find(c => c.name === "Shard Diver").tier, "1");
  assert.ok(creatures.find(c => c.name === "Augerwing").abilities.some(a => a.name === "Embalming Enzymes"));
});
