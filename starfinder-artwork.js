export function creatureArtwork(creature, creatures) {
 const sameGroup = other => creature.family && creature.page != null &&
  other.family === creature.family && other.page === creature.page &&
  (creature.archive != null ? other.archive === creature.archive :
   creature.source && other.source === creature.source && other.archive == null);
 const group = [creature, ...creatures.filter(other => other !== creature && sameGroup(other))];
 return [...new Set(group.flatMap(item => [item.artwork, ...(Array.isArray(item.artworks) ? item.artworks : [])]).filter(path => typeof path === "string" && path))];
}
