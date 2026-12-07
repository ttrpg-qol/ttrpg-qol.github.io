import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

test("Devastation Ark archives include the three full volumes", async () => {
  const creatures = JSON.parse(await readFile(new URL("./data/starfinder-devastation-ark.json", import.meta.url), "utf8"));
  assert.equal(creatures.length, 21);
  assert.equal(new Set(creatures.map((c) => `${c.source}:${c.name}`)).size, 21);
  for (const creature of creatures) {
    assert.ok(creature.core.includes("DEFENSE") && creature.core.includes("OFFENSE") && creature.core.includes("STATISTICS"), creature.name);
    assert.ok(creature.lore && creature.abilities.length && creature.artwork, creature.name);
    await access(new URL(`./${creature.artwork}`, import.meta.url));
  }
  assert.ok(creatures.find((c) => c.name === "Tapestry Moth").abilities.some((ability) => ability.name === "Tapestry Moth Gestation"));
  assert.equal(creatures.find((c) => c.name === "Giant, Eclipse").cr, "19");
});
