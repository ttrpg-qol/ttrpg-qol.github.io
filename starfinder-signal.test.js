import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

test("Signal of Screams archive creatures include stat blocks and artwork", async () => {
  const creatures = JSON.parse(await readFile(new URL("./data/starfinder-signal-of-screams.json", import.meta.url), "utf8"));
  assert.equal(creatures.length, 21);
  assert.equal(new Set(creatures.map((c) => `${c.source}:${c.name}`)).size, 21);
  for (const creature of creatures) {
    assert.ok(creature.core.includes("DEFENSE") && creature.core.includes("OFFENSE") && creature.core.includes("STATISTICS"), creature.name);
    assert.ok(creature.lore && creature.abilities.length, creature.name);
    assert.ok(creature.artwork, creature.name);
    await access(new URL(`./${creature.artwork}`, import.meta.url));
  }
  assert.ok(creatures.find((c) => c.name === "Niaq").abilities.some((ability) => ability.name === "Niaq Virus"));
  assert.ok(creatures.find((c) => c.name === "Vespers Hound").abilities.some((ability) => ability.name === "Slip through the Shadows (Su)"));
});
