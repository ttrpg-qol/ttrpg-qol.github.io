import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

test("Drift Hackers archives retain complete creature statistics", async () => {
  const creatures = JSON.parse(await readFile(new URL("./data/starfinder-drift-hackers.json", import.meta.url), "utf8"));
  assert.equal(creatures.length, 22);
  for (const creature of creatures) {
    if (!creature.tier && creature.name !== "Lurking Spyware") assert.ok(creature.core.includes("DEFENSE") && creature.core.includes("OFFENSE") && creature.core.includes("STATISTICS"), creature.name);
    assert.ok(creature.lore && Array.isArray(creature.abilities), creature.name);
    if (creature.artwork) await access(new URL(`./${creature.artwork}`, import.meta.url));
  }
  assert.equal(creatures.filter(c => c.source === "Drift Hackers: Into the Dataverse").length, 9);
  assert.ok(creatures.find(c => c.name === "Lurking Spyware").core.includes("Alien Archive 2, page 102"));
  assert.ok(creatures.find(c => c.name === "Overlord Algorithm").abilities.some(a => a.name === "Virtual Dependency (Ex)"));
  assert.ok(creatures.find(c => c.name === "Data-Corrupted Sro").abilities.some(a => a.name === "Data Infection"));
  assert.ok(creatures.find(c => c.name === "Ravenous Skull Swarm").abilities.some(a => a.name === "Bloody Bites (Ex)"));
});
