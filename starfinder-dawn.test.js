import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

test("Dawn of Flame archives preserve creature and starship variants", async () => {
  const creatures = JSON.parse(await readFile(new URL("./data/starfinder-dawn-of-flame.json", import.meta.url), "utf8"));
  assert.equal(creatures.length, 40);
  assert.equal(new Set(creatures.map((c) => `${c.source}:${c.name}:${c.cr}:${c.tier || ''}`)).size, 40);
  for (const creature of creatures) {
    assert.ok(creature.core && creature.lore && Array.isArray(creature.abilities), creature.name);
    if (creature.artwork) await access(new URL(`./${creature.artwork}`, import.meta.url));
    if (!/starship/i.test(creature.type)) assert.ok(creature.core.includes("DEFENSE") && creature.core.includes("OFFENSE") && creature.core.includes("STATISTICS"), creature.name);
  }
  assert.equal(creatures.filter((c) => c.name === "Fire Whale").length, 2);
  assert.equal(creatures.find((c) => c.name === "Fire Whale" && c.tier).tier, "1/4");
  assert.ok(creatures.find((c) => c.name === "Wysp Conductor").abilities.find((a) => a.name === "Resonance (Ex)").text.length > 100);
});
