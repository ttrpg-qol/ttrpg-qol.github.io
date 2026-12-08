import test from "node:test";
import assert from "node:assert/strict";
import { creatureArtwork } from "./starfinder-artwork.js";

test("collects and deduplicates all artwork under the same creature header", () => {
 const creature = {archive: 1, page: 6, family: "Guard", artwork: "one.webp"};
 const variant = {archive: 1, page: 6, family: "Guard", artwork: "two.webp", artworks: ["one.webp", "three.webp"]};
 assert.deepEqual(creatureArtwork(creature, [creature, variant, {...variant, archive: 2, artwork: "other.webp"}]), ["one.webp", "two.webp", "three.webp"]);
});

test("keeps adventure artwork within its source and handles missing images", () => {
 const creature = {source: "Book A", page: 5, family: "Alien"};
 assert.deepEqual(creatureArtwork(creature, [creature, {...creature, source: "Book B", artwork: "other.webp"}]), []);
});
