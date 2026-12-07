import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Attack of the Swarm archives retain their creature and starship statistics", async () => {
  const entries = JSON.parse(await readFile(new URL("./data/starfinder-attack-of-the-swarm.json", import.meta.url), "utf8"));
  assert.equal(entries.length, 41);
  assert.equal(new Set(entries.map((entry) => `${entry.source}:${entry.name}`)).size, 41);
  const sourceCounts = new Map();
  for (const entry of entries) {
    sourceCounts.set(entry.source, (sourceCounts.get(entry.source) || 0) + 1);
    assert.ok(entry.page >= 55 && entry.page <= 61);
    assert.ok(entry.core.includes("ECOLOGY") && entry.lore && entry.abilities.length, entry.name);
    assert.ok(entry.abilities.every((ability) => ability.name && ability.text), entry.name);
    if (entry.tier) {
      assert.match(entry.type, /starship/i);
      assert.equal(entry.cr, "—");
      assert.equal(entry.xp, null);
      assert.match(entry.core, /CREW ACTIONS/);
    } else {
      assert.ok(Number.isFinite(entry.xp));
      assert.ok(entry.core.includes("DEFENSE") && entry.core.includes("OFFENSE"), entry.name);
      if (entry.name !== "Swarm Vorphoma") assert.ok(entry.core.includes("STATISTICS"), entry.name);
    }
  }
  assert.deepEqual([...sourceCounts.values()], [7, 7, 6, 7, 7, 7]);
  assert.equal(entries.filter((entry) => entry.tier).length, 3);
  assert.ok(entries.find((entry) => entry.name === "Swarm Antecursor").abilities.some((ability) => ability.name === "Paralytic Neurotoxin" && ability.text.includes("Fortitude DC 14")));
  assert.match(entries.find((entry) => entry.name === "Troop, Swarm Dredger").abilities.find((ability) => ability.name === "Troop Defenses (Ex)").text, /half damage/);
  assert.match(entries.find((entry) => entry.name === "Virtual Phantom").core, /Melee shocking touch[^\n]*\nRanged electrical surge/);
});
