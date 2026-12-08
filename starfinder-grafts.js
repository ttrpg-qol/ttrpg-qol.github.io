// Resolve an ability from the named graft in the same source text.
export function resolveGraftAbility(ability, creature) {
 const reference=/\bSee\s+([A-Za-z][A-Za-z’' -]*?)\s+template\s+graft\s+(?:on\s+page\s+\d+|above|below)\s*\./i.exec(ability.text);
 if(!reference || !creature.mechanics)return ability.text;
 const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
 const heading=new RegExp(`^${escape(reference[1].trim()).replace(/\s+/g,"\\s+")}\\s+template\\s+graft(?:\\s*\\([^\\n]*\\))?\\s*$`,"im");
 const match=heading.exec(creature.mechanics);
 if(!match)return ability.text;
 const section=creature.mechanics.slice(match.index+match[0].length);
 const definition=new RegExp(`^${escape(ability.name).replace(/\s+/g,"\\s+")}[ \\t]+\\((?:Ex|Su|Sp)\\):[ \\t]*([\\s\\S]*?)(?=\\n[A-Z][A-Za-z’' -]+[ \\t]+(?:\\((?:Ex|Su|Sp)\\):|Template Graft)|\\n\\s*\\d{1,3}\\s*\\n\\s*ALIEN ARCHIVE|(?![\\s\\S]))`,"im").exec(section);
 if(!definition)return ability.text;
 // Page furniture following a reference is not part of the ability.
 const suffix=ability.text.slice(reference.index+reference[0].length).split(/\n\s*\d{1,3}\s*\n\s*ALIEN ARCHIVE/i)[0].trim();
 return [definition[1].trim(),suffix].filter(Boolean).join(" ");
}
