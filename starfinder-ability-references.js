// Prefer a definition in the creature's own source: abilities with the same
// name can have different rules in different books or creature families.
export function resolveLocalAbilityReference(ability, creature) {
 if (!/\bsee\s+(?:page\s+\d+|above)\b/i.test(ability.text) || !creature.mechanics) return ability.text;
 const name = ability.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
 const heading = new RegExp(`^[ \\t]*${name}[ \\t]*\\((?:Ex|Su|Sp)\\)[ \\t]*`, 'gim');
 const text = creature.mechanics;
 for (const match of text.matchAll(heading)) {
  let definition = text.slice(match.index + match[0].length);
  const end = definition.search(/\n\s*(?:[A-Z][A-Za-z’' -]{1,48}\s*\((?:Ex|Su|Sp)\)|[A-Z][A-Z0-9’' -]{3,}\s+C\s*R\s*[\d/]+|\d{1,3}\s*\n\s*ALIEN ARCHIVE|RACIAL TRAITS\b)/);
  if (end < 0) continue;
  definition = definition.slice(0, end);
  definition = definition.trim();
  if (!definition || /^see\s+(?:page\s+\d+|above)\b/i.test(definition)) continue;
  return ability.text.replace(/\bsee\s+(?:page\s+\d+|above)\b\.?/ig, definition);
 }
 return ability.text;
}

// Wrap the shared extractor so encounter cards and exports use the same text.
export function createResolvedSourceParts(extract, creatures, extras = []) {
 let index;
 const nameKey = name => name.toLocaleLowerCase().replace(/[’‘]/g, "'");
 const sourceKey = c => c.source || `Alien Archive ${c.archive || 1}`;
 function buildIndex() {
  index = new Map();
  const add = (source, page, name, text) => {
   if (!text || /\bsee\s+(?:page\s+\d+|above)\b/i.test(text)) return;
   const key = `${source}|${page}|${nameKey(name)}`;
   if (!index.has(key)) index.set(key, text);
  };
  for (const c of creatures) for (const a of extract(c).abilities || []) add(sourceKey(c), c.page, a.name, a.text);
  for (const e of extras) add(`Alien Archive ${e.archive}`, e.page, e.name, e.text);
 }
 return creature => {
  const result = extract(creature);
  if (!Array.isArray(result.abilities)) return result;
  return {...result, abilities: result.abilities.map(ability => {
   let text = resolveLocalAbilityReference(ability, creature);
   const match = /\bsee\s+page\s+(\d+)\b\.?/i.exec(text);
   if (match) {
    if (!index) buildIndex();
    const definition = index.get(`${sourceKey(creature)}|${match[1]}|${nameKey(ability.name)}`);
    if (definition) text = text.slice(0, match.index) + definition + text.slice(match.index + match[0].length);
   }
   return {...ability, text};
  })};
 };
}
