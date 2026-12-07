import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Mechageddon colossi and threats retain their split-page statistics", async () => {
  const creatures = JSON.parse(await readFile(new URL("./data/starfinder-mechageddon.json", import.meta.url), "utf8"));
  assert.equal(creatures.length, 7);
  for (const c of creatures) assert.ok(c.core.includes("DEFENSE") && c.core.includes("OFFENSE") && c.core.includes("STATISTICS"), c.name);
  assert.equal(creatures.find(c => c.name === "Gorged Drakogor").xp, 614400);
  assert.ok(creatures.find(c => c.name === "Gnarefuroid").abilities.some(a => a.name === "Vile Residue (Ex)"));
});

test("Scoured Stars species and Dhurus retain their statistics", async () => {
  const creatures = JSON.parse(await readFile(new URL("./data/starfinder-scoured-stars.json", import.meta.url), "utf8"));
  assert.equal(creatures.length, 2);
  assert.ok(creatures.find(c => c.name === "Dhurus").abilities.some(a => a.name === "Font of Immortality (Su)"));
  assert.ok(creatures.find(c => c.name === "Syngnathrix").core.includes("STATISTICS"));
});
