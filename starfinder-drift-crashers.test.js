import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

test("Drift Crashers archives retain creature and living starship records", async () => {
  const creatures = JSON.parse(await readFile(new URL("./data/starfinder-drift-crashers.json", import.meta.url), "utf8"));
  assert.equal(creatures.length, 25);
  for (const creature of creatures) {
    assert.ok(creature.core && creature.lore && Array.isArray(creature.abilities), creature.name);
    if (!creature.tier) assert.ok(creature.core.includes("DEFENSE") && creature.core.includes("OFFENSE") && creature.core.includes("STATISTICS"), creature.name);
    if (creature.artwork) await access(new URL(`./${creature.artwork}`, import.meta.url));
  }
  assert.equal(creatures.find(c => c.name === "Astral Leviathan").tier, "4");
  assert.equal(creatures.find(c => c.name === "Hellhound Ravager").cr, "12");
});
