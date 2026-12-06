const rowsEl = document.querySelector("#creature-rows");
const nameFilter = document.querySelector("#name-filter");
const typeFilter = document.querySelector("#type-filter");
const starshipFilter = document.querySelector("#starship-filter");
const minFilter = document.querySelector("#cr-min");
const maxFilter = document.querySelector("#cr-max");
const count = document.querySelector("#creature-count");
const ruleDialog = document.querySelector("#rule-dialog");
const listPage = document.querySelector("#bestiary-main");
const detailPage = document.querySelector("#detail-page");
let creatures = [];
let rules = [];
let abilityReferenceText = new Map();
let sort = { key: "name", direction: 1 };
const crValue = (cr) => { if (!cr || cr === "—") return -1; const [a,b] = cr.split("/").map(Number); return b ? a / b : a; };
const cleanType = (type) => type.replace(/^(?:Fine|Diminutive|Tiny|Small|Medium|Large|Huge|Gargantuan|Colossal)\s+/, "").split(" (")[0];
function filtered() {
  const query = nameFilter.value.trim().toLocaleLowerCase();
  const type = typeFilter.value;
  const starships = starshipFilter.value;
  const min = minFilter.value === "" ? -Infinity : Number(minFilter.value);
  const max = maxFilter.value === "" ? Infinity : Number(maxFilter.value);
  return creatures.filter(c => (!query || c.name.toLocaleLowerCase().includes(query)) && (!type || cleanType(c.type) === type) && (starships === "all" || (starships === "only" ? /starship/i.test(c.type) : !/starship/i.test(c.type))) && crValue(c.cr) >= min && crValue(c.cr) <= max)
    .sort((a,b) => { const av = sort.key === "cr" ? crValue(a.cr) : sort.key === "xp" ? (a.xp ?? -1) : a[sort.key].toLocaleLowerCase(); const bv = sort.key === "cr" ? crValue(b.cr) : sort.key === "xp" ? (b.xp ?? -1) : b[sort.key].toLocaleLowerCase(); return (typeof av === "number" ? av-bv : av.localeCompare(bv)) * sort.direction; });
}
const formatXp = (xp) => Number(xp).toLocaleString("en-US");
function render() {
 const list = filtered(); count.textContent = list.length.toLocaleString();
 rowsEl.replaceChildren(...list.map(c => { const tr=document.createElement("tr"); tr.tabIndex=0; tr.setAttribute("role","button"); tr.setAttribute("aria-label",`View ${c.name}, CR ${c.cr}`); tr.dataset.id=String(creatures.indexOf(c));
  for(const [value,cls] of [[c.name,"creature-name"],[`CR ${c.cr}`,""],[c.type,"creature-type"],[c.xp == null ? "—" : formatXp(c.xp),""]]) {const td=document.createElement("td");td.textContent=value;td.className=cls;tr.append(td);} return tr; }));
 document.querySelector("#empty-state").hidden = list.length > 0;
}
function linkedRules(text) {
 let safe = text;
 for (const rule of [...rules].sort((a,b)=>b.name.length-a.name.length)) {
   const re = new RegExp(`\\b${rule.name.replace(/[.*+?^${}()|[\\]\\]/g,"\\$&")}\\b`,"gi");
   safe = safe.replace(re, m => `[[RULE:${rule.name}]]`);
 }
 return safe;
}
function escapeRegExp(value) { return value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"); }
function findLoreTransition(text) {
 const lines=text.split(/\r?\n/);
 const widths=lines.map(line=>line.trim().length).filter(length=>length>=35&&length<=100).sort((a,b)=>a-b);
 const typicalWidth=widths.length?widths[Math.floor((widths.length-1)*0.8)]:60;
 let offset=0;
 for(let i=1;i<lines.length;i++) {
  const previous=lines[i-1].trim(),next=lines[i].trim();
  const nextOffset=offset+lines[i-1].length+1;
  const startsNarrative=/^[“‘"'(]?[A-Z]/.test(next)&&!/^\s*[A-Z][A-Za-z’' -]{1,48}\s+\((?:Ex|Su|Sp)\)/.test(next)&&!/^\d{1,3}$/.test(next);
  const soundsMechanical=/^(?:A creature|The creature|When|If|As a|Once per|Each time|The target|This ability|At the beginning|On a successful|A target)\b/i.test(next);
  const candidate=text.slice(nextOffset);
  const sentenceCount=(candidate.slice(0,2000).match(/[.!?](?=\s|$)/g)||[]).length;
  if(/[.!?][”’"')\]]?$/.test(previous)&&previous.length<typicalWidth*0.94&&startsNarrative&&!soundsMechanical&&candidate.length>240&&sentenceCount>=3) return nextOffset;
  offset=nextOffset;
 }
 return -1;
}
function sourceParts(c) {
 const text=c.mechanics||"";
 const aliases=[c.name,c.family,...c.name.split(",").map(x=>x.trim())].filter(Boolean).map(x=>x.toLowerCase());
 const cr=escapeRegExp(c.cr).replace(/\\\//g,"\\s*\\/\\s*");
 const xp=c.xp==null?"(?:[\\d,]+|[—–-])":escapeRegExp(c.xp.toLocaleString("en-US"));
 const headerRe=/^([^\n]{2,110}?)\s+(?:C\s*R|CR)\s*([\d/—–-]+)\s*\r?\n\s*XP\s*([\d,]+|[—–-])\s*$/gim;
 const sizeLine=/^\s*(?:LG|NG|CG|LN|N|CN|LE|NE|CE)\s+(?:Fine|Diminutive|Tiny|Small|Medium|Large|Huge|Gargantuan|Colossal)\s+[^\n]+/im;
 const typeAfter=(position)=>{
  let cursor=position,skipped=0;
  for(let i=0;i<5&&cursor<text.length;i++) {
   const lineEnd=text.indexOf("\n",cursor);const end=lineEnd<0?text.length:lineEnd;
   const line=text.slice(cursor,end).trim();
   const match=sizeLine.exec(line);
   if(match)return cursor+match.index;
   if(!line){cursor=end+1;continue;}
   if(/^(?:C\s*R|CR|XP|DEFENSE|OFFENSE|STATISTICS|ECOLOGY|SPECIAL ABILITIES)\b/i.test(line)||/^[A-Z0-9 ,’'-]{6,}$/.test(line))return -1;
   if(line.length>72||++skipped>2)return -1;
   cursor=end+1;
  }
  return -1;
 };
 const candidates=[];
 for(const m of text.matchAll(headerRe)) {
  const foundXp=/^[—–-]$/.test(m[3])?null:Number(m[3].replace(/,/g,""));
  if(m[2].replace(/\s/g,"")!==c.cr.replace(/\s/g,"")||foundXp!==c.xp)continue;
  const title=m[1].toLowerCase();
  const exact=title.includes(c.name.toLowerCase());
  if(!exact&&!aliases.slice(1).some(alias=>title.includes(alias)))continue;
  const after=m.index+m[0].length;const typeIndex=typeAfter(after);
  if(typeIndex>=0)candidates.push({typeIndex,headerEnd:after,score:exact?2:1});
 }
 candidates.sort((a,b)=>b.score-a.score||a.typeIndex-b.typeIndex);
 let start=candidates[0]?.typeIndex??-1;
 if(start<0) {
  const xpRe=new RegExp(`(?:C\\s*R|CR)\\s*${cr}\\s*\\r?\\n\\s*XP\\s*${xp}\\s*`,"ig");
  for(const m of text.matchAll(xpRe)) {const typeIndex=typeAfter(m.index+m[0].length);if(typeIndex>=0){start=typeIndex;break;}}
 }
 if(start<0)return{core:"",abilities:"",lore:""};
 const ecology=text.indexOf("ECOLOGY",start);
 const org=ecology>=0?text.indexOf("Organization",ecology):-1;
 let coreEnd=start;
 if(org>=0) {
  let pos=text.indexOf("\n",org);
  for(let i=0;i<7&&pos>=0;i++) {
   const next=pos+1;const line=text.slice(next,text.indexOf("\n",next)<0?text.length:text.indexOf("\n",next)).trim();
   if(!line){pos=next;continue;}
   if(/^(?:SPECIAL ABILITIES|RACIAL TRAITS|APPENDIX|\d+\s*$|ALIEN ARCHIVE)/i.test(line)||(/^[A-Z]/.test(line)&&line.length>45&&/[.!?]$/.test(line)))break;
   pos=text.indexOf("\n",next);
  }
  coreEnd=pos>org?pos:Math.min(text.length,org+420);
 } else {
  const defense=text.indexOf("DEFENSE",start);const offense=text.indexOf("OFFENSE",start);const stat=text.indexOf("STATISTICS",start);
  coreEnd=[defense,offense,stat].filter(i=>i>start).reduce((a,b)=>Math.max(a,b),start+900);
 }
 const followingBlock=[...text.matchAll(headerRe)].find(m=>m.index>start&&typeAfter(m.index+m[0].length)>=0);
 if(followingBlock)coreEnd=Math.min(coreEnd,followingBlock.index);
 // When the last stat block on a spread is followed immediately by family lore,
 // the prose can otherwise be mistaken for part of its Ecology organization.
 if(org>=0) {
  const loreVerbs="are|is|have|has|often|live|lives|stand|stands|tend|tends|can|may|will|move|moves|inhabit|inhabits|use|uses|depend|depends|form|forms|make|makes|serve|serves|remain|remains|flourish|flourishes|possess|possesses|fight|fights|feed|feeds|produce|produces|originate|originates|evolve|evolves|rely|relies|hunt|hunts|create|creates";
  let clippedLore=false;
  for(const alias of [...aliases].sort((a,b)=>b.length-a.length)) {
   const intro=new RegExp(`(?:^|\\n)\\s*(?:(?:a|an|the)\\s+)?${escapeRegExp(alias)}\\s+(?:${loreVerbs})\\b`,'ig');
   intro.lastIndex=org;
   let match;
   while((match=intro.exec(text))&&match.index<coreEnd) {
    const aliasOffset=match[0].toLowerCase().lastIndexOf(alias);
    const loreLineStart=text.lastIndexOf("\n",match.index+aliasOffset)+1;
    const prose=text.slice(match.index+aliasOffset);
    const sentenceCount=(prose.slice(0,2000).match(/[.!?](?=\s|$)/g)||[]).length;
    if(prose.length>240&&sentenceCount>=3) {coreEnd=Math.min(coreEnd,loreLineStart);clippedLore=true;break;}
   }
   if(clippedLore)break;
  }
 }
 const nextHeader=headerRe.exec(text.slice(coreEnd));const nextBlock=nextHeader?coreEnd+nextHeader.index:text.length;
 const specials=text.indexOf("SPECIAL ABILITIES",coreEnd);
 const abilities=[];
 const abilityRanges=[];
 let inferredLore="";
 if(specials>=0&&specials<nextBlock) {
  const section=text.slice(specials+"SPECIAL ABILITIES".length,nextBlock);
  const nestedStatBlock=/^\s*[A-Z][A-Z ’'-]{1,60}\s+(?:C\s*R|CR)\s*[—–-]\s*\r?\n\s*XP\s*[—–-]\s*$/gm;
  const nestedBlock=nestedStatBlock.exec(section)?.index??-1;
  const sectionEnd=nestedBlock>=0?nestedBlock:section.length;
  const abilityText=section.slice(0,sectionEnd);
  const abilityRe=/^\s*([A-Z][A-Za-z’' -]{1,48}?)\s+\((?:Ex|Su|Sp)\)\s*/gm;
  const matches=[...abilityText.matchAll(abilityRe)];
  for(let i=0;i<matches.length;i++) {
   const m=matches[i],end=matches[i+1]?.index??abilityText.length;
   const rawDescription=abilityText.slice(m.index+m[0].length,end);
   let description=rawDescription.trim();
   const transition=findLoreTransition(rawDescription);
   if(transition>0) {
    description=rawDescription.slice(0,transition).trim();
    if(!inferredLore)inferredLore=rawDescription.slice(transition).trim();
   }
   if(description.length>8) {
    const descriptionStart=specials+"SPECIAL ABILITIES".length+m.index+m[0].length;
    abilityRanges.push({start:descriptionStart,end:descriptionStart+description.length});
    abilities.push({name:m[1].trim(),text:description});
    if(!inferredLore) {
     const transition=findLoreTransition(abilityText.slice(m.index+m[0].length,end));
     if(transition>=0)inferredLore=abilityText.slice(m.index+m[0].length+transition).trim();
    }
   }
  }
 }
 let lore="";
 const lastAbilitiesHeading=text.lastIndexOf("SPECIAL ABILITIES");
 const loreSearchStart=0;
 for(const alias of [...aliases].sort((a,b)=>b.length-a.length)) {
  const plural=alias.endsWith("fungus")?alias.slice(0,-5)+"fungi":alias.endsWith("y")?alias.slice(0,-1)+"ies":alias.endsWith("s")?alias:alias+"s";
  const intro=new RegExp(`(?:^|\\n)\\s*(?:(?:a|an|the)\\s+)?(?:${escapeRegExp(alias)}|${escapeRegExp(plural)})\\s+(?:are|is|have|has|often|live|lives|stand|stands|tend|tends|can|may|will|move|moves|inhabit|inhabits|use|uses|depend|depend(?:s)?|form|forms|make|makes|serve|serves|remain|remains|flourish|flourishes|possess|possesses|fight|fights|feed|feeds|produce|produces|originate|originates|evolve|evolves|rely|relies|hunt|hunts|create|creates)\\b`,"ig");intro.lastIndex=loreSearchStart;
  let m;
  while((m=intro.exec(text))&&abilityRanges.some(range=>m.index>=range.start&&m.index<range.end)){}
  if(!m)continue;
  let tail=text.slice(m.index+m[0].length);
  const end=tail.search(/\n\s*(?:RACIAL TRAITS|APPENDIX|\d{1,3}\s*\nALIEN ARCHIVE|[A-Z][A-Z ]{7,}\n)/);
  if(end>180)tail=tail.slice(0,end);
  lore=(m[0].trim()+" "+tail).replace(/\n(?:ALIEN ARCHIVE|APPENDIX 4|APPENDIX 3:|APPENDIX 2:|APPENDIX 1:|UNIVERSAL CREATURE RULES|CREATING MONSTERS AND OTHER NPCS|SUMMONING CREATURES|SIMPLE TEMPLATE GRAFTS|\d{1,3}(?=\s*\n))\s*/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
  if(lore.length>120)break;
 }
 if(!lore&&inferredLore)lore=inferredLore;
 if(!lore) {
  const tail=text.slice(Math.max(start,coreEnd));
  const narrative=findLoreTransition(tail);
  if(narrative>=0) {
   let recovered=tail.slice(narrative).trim();
   const end=recovered.search(/\n\s*(?:RACIAL TRAITS|APPENDIX|ENCOUNTERING|\d{1,3}\s*\n\s*ALIEN ARCHIVE|[A-Z][A-Z ’'-]{7,}\n)/i);
   if(end>180)recovered=recovered.slice(0,end).trim();
   lore=recovered;
  }
 }
 if(/^(?:[A-Z][A-Z0-9’' -]{3,}\s+(?:C\s*R|CR)\s*[\d/—–-]|(?:LG|NG|CG|LN|N|CN|LE|NE)\s+(?:Fine|Diminutive|Tiny|Small|Medium|Large|Huge|Gargantuan|Colossal)\b|(?:Init|DEFENSE|OFFENSE|STATISTICS|ECOLOGY)\b)/i.test(lore.trim()))lore="";
 return{core:text.slice(start,coreEnd).trim(),abilities,lore};
}
function formatLoreText(text) {
 if(!text)return "Flavor text for this creature is not available in the extracted source yet.";
 const lines=text.split(/\r?\n/);
 // PDF text extraction preserves visual line wraps but often drops the indentation
 // that marks a new paragraph. Estimate the column width from this lore block,
 // then keep sentence-ending lines that leave substantial unused space as breaks.
 const widths=lines.map(line=>line.trim().length).filter(length=>length>=35&&length<=100).sort((a,b)=>a-b);
 const typicalWidth=widths.length?widths[Math.floor((widths.length-1)*0.8)]:60;
 const shortLineLimit=typicalWidth*0.84;
 const paragraphs=[];
 let current=[];
 for(let i=0;i<lines.length;i++) {
  const line=lines[i].trim();
  if(!line) {
   if(current.length){paragraphs.push(current.join(" ").trim());current=[];}
   continue;
  }
  if(current.length) {
   const previous=current[current.length-1].trim();
   const beginsNewSentence=/^[“‘"'(]?[A-Z]/.test(line);
   const endedSentence=/[.!?][”’"')\]]?$/.test(previous);
   if(endedSentence&&beginsNewSentence&&previous.length<shortLineLimit) {
    paragraphs.push(current.join(" ").trim());current=[];
   }
  }
  current.push(line);
 }
 if(current.length)paragraphs.push(current.join(" ").trim());
 return paragraphs.join("\n\n");
}
function indexAbilityReferenceText() {
 abilityReferenceText=new Map();
 const definitionPattern=/^[ \t]*([A-Z][A-Za-z’' -]{1,48}?)\s+\((?:Ex|Su|Sp)\)\s*/gm;
 for(const creature of creatures) {
  const text=creature.mechanics||"",definitions=[...text.matchAll(definitionPattern)];
  for(let i=0;i<definitions.length;i++) {
   const definition=definitions[i],start=definition.index+definition[0].length,next=definitions[i+1]?.index??text.length;
   let description=text.slice(start,next).trim();
   const cutoff=description.search(/\n\s*(?:\d{1,3}\s*\n\s*ALIEN ARCHIVE|[A-Z][A-Z0-9’' -]{3,}\s+C\s*R\s*[\d/]+)/i);
   if(cutoff>0)description=description.slice(0,cutoff).trim();
   if(!description||/^See\s+(?:page\s+\d+|above)\b/i.test(description))continue;
   const key=definition[1].trim().toLocaleLowerCase();if(!abilityReferenceText.has(key))abilityReferenceText.set(key,description);
  }
 }
 for(const creature of creatures)for(const ability of sourceParts(creature).abilities) {
  const key=ability.name.toLocaleLowerCase();if(!abilityReferenceText.has(key)&&!/^\s*See\s+(?:page\s+\d+|above)\b/i.test(ability.text))abilityReferenceText.set(key,ability.text);
 }
}
function resolvedAbilityText(ability) {
 return /^\s*See\s+(?:page\s+\d+|above)\b/i.test(ability.text)
  ? abilityReferenceText.get(ability.name.toLocaleLowerCase())||ability.text
  : ability.text;
}
function addRuleText(parent,text) {
 const names=rules.map(r=>r.name).sort((a,b)=>b.length-a.length);
 if(!names.length){parent.textContent=text;return;}
 const matcher=new RegExp(names.map(escapeRegExp).join("|")+"|$","gi");let cursor=0;
 for(const m of text.matchAll(matcher)) {
  if(m.index>cursor)parent.append(document.createTextNode(text.slice(cursor,m.index)));
  if(m[0]) {const rule=rules.find(r=>r.name.toLowerCase()===m[0].toLowerCase());const ref=document.createElement("span");ref.className="rule-ref";ref.textContent=m[0];ref.dataset.tip=rule?.text||"";ref.tabIndex=0;ref.setAttribute("role","button");ref.setAttribute("aria-label",`${rule?.name}: ${rule?.text||"Universal rule"}`);ref.addEventListener("click",()=>showRule(rule));ref.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();showRule(rule);}});parent.append(ref);cursor=m.index+m[0].length;}
 }
}
const statLabels=["Spell-Like Abilities","Defensive Abilities","Offensive Abilities","Other Abilities","Special Abilities","Fast Healing","Regeneration","Organization","Environment","Languages","Weaknesses","Immunities","Resistances","Vulnerabilities","Perception","Senses","Skills","Speed","Melee","Ranged","Fort","Ref","Will","Init","EAC","KAC","AC","HP","DR","SR","Aura","Space","Reach","Feats","Gear"];
const statLabelPattern=new RegExp(`(^|[;\\n])(\\s*)(${statLabels.sort((a,b)=>b.length-a.length).map(escapeRegExp).join("|")})(?=\\s|:)`,"gim");
function addStatCopy(parent,text) {
 let cursor=0;
 for(const match of text.matchAll(statLabelPattern)) {
  if(match.index>cursor)addRuleText(parent,text.slice(cursor,match.index));
  parent.append(document.createTextNode(`${match[1]}${match[2]}`));const label=document.createElement("strong");label.textContent=match[3];parent.append(label);cursor=match.index+match[0].length;
 }
 if(cursor<text.length)addRuleText(parent,text.slice(cursor));
}
function addStatSection(parent,title,text) {
 if(!text.trim())return;
 const section=document.createElement("section");section.className="stat-section";
 const heading=document.createElement("h2");heading.textContent=title;section.append(heading);
 let copy=text.trim(),tableData=null,tableAfter=false;
 if(title==="STATISTICS") {
  const scores=copy.match(/Str\s+([^;\n]+);\s*Dex\s+([^;\n]+);\s*Con\s+([^;\n]+);\s*Int\s+([^;\n]+);\s*Wis\s+([^;\n]+);\s*Cha\s+([^;\n]+)/i);
  if(scores){tableData={labels:["Str","Dex","Con","Int","Wis","Cha"],values:scores.slice(1)};copy=copy.replace(scores[0],"").trim();}
 }
 if(title==="DEFENSE") {
  const saves=copy.match(/Fort\s+([+−-]\d+)\s*;\s*Ref\s+([+−-]\d+)\s*;\s*Will\s+([+−-]\d+)/i);
  if(saves){tableData={labels:["Fort","Ref","Will"],values:saves.slice(1)};copy=copy.replace(saves[0],"").trim();tableAfter=true;}
 }
 const addTable=()=>{if(!tableData)return;const table=document.createElement("table");table.className="stat-value-table";const labels=document.createElement("tr"),values=document.createElement("tr");for(const label of tableData.labels){const cell=document.createElement("th");cell.scope="col";cell.textContent=label;labels.append(cell);}for(const value of tableData.values){const cell=document.createElement("td");cell.textContent=value.trim();values.append(cell);}table.append(labels,values);section.append(table);};
 const content=document.createElement("div");content.className="stat-section-copy";if(tableData&&!tableAfter)addTable();if(copy)addStatCopy(content,copy);if(copy)section.append(content);if(tableData&&tableAfter)addTable();parent.append(section);
}
function normalizeAbilityText(text) {
 let result="";
 for(const rawLine of text.replace(/\r/g,"").split("\n")) {
  let line=rawLine.trim();if(!line)continue;
  if(/^D\s+/.test(line)) {
   line=line.replace(/^D\s+/,"");
   if(/^A\s+[a-z]\s+[a-z]{2,}/.test(line))line=line.replace(/^A\s+([a-z])\s+([a-z]{2,})/,"A $1$2");
   else line=line.replace(/^([A-Za-z])\s+([a-z]{2,})/,"$1$2");
   result+=`${result?"\n":""}• ${line}`;
  } else result+=`${result&&!result.endsWith("\n")?" ":""}${line}`;
 }
 return result;
}
function openCreature(c) {
 listPage.hidden=true; detailPage.hidden=false;
 window.scrollTo({top:0,behavior:"instant"});
 document.title=`Relic — ${c.name} | Starfinder Bestiary`;
 document.querySelector("#detail-name").textContent=c.name;
 const meta=document.querySelector("#detail-meta"); meta.replaceChildren();
 for(const val of [`CR ${c.cr}`,c.xp == null ? null : `${formatXp(c.xp)} XP`,c.type,`ALIEN ARCHIVE ${c.archive||1} · P. ${c.page}`].filter(Boolean)){const s=document.createElement("span");s.className="detail-chip";s.textContent=val.toUpperCase();meta.append(s);}
 const body=document.querySelector("#detail-body");body.replaceChildren();
 const art=document.createElement("div");art.className="art-placeholder";art.textContent="Artwork · Coming soon";art.setAttribute("role","img");art.setAttribute("aria-label","Creature artwork coming soon");body.append(art);
 const source=sourceParts(c),core=source.core;
 const statblock=document.createElement("div");statblock.className="formatted-statblock";
 const top=document.createElement("div");top.className="statblock-topline";
 const cr=document.createElement("span");cr.className="statblock-cr";cr.textContent=`CR ${c.cr}`;top.append(cr);
 if(c.xp!=null){const xp=document.createElement("span");xp.className="statblock-xp";xp.textContent=`XP ${formatXp(c.xp)}`;top.append(xp);}
 const book=document.createElement("button");book.type="button";book.className="lore-toggle";book.innerHTML="📖";book.title="Show or hide creature lore";book.setAttribute("aria-label","Show creature lore");book.setAttribute("aria-expanded","false");top.append(book);
 statblock.append(top);
 const identity=core.match(/(?:LG|NG|CG|LN|N|CN|LE|NE|CE)\s+(?:Fine|Diminutive|Tiny|Small|Medium|Large|Huge|Gargantuan|Colossal)\s+[^\n]+/i)?.[0]||c.type;
 const identityLine=document.createElement("div");identityLine.className="statblock-identity";addRuleText(identityLine,identity);statblock.append(identityLine);
 const boundaries=["DEFENSE","OFFENSE","STATISTICS","ECOLOGY"];
 const starts=boundaries.map(label=>({label,index:core.indexOf(label)})).filter(x=>x.index>=0).sort((a,b)=>a.index-b.index);
 if(starts.length){
  const profile=core.slice(0,starts[0].index).replace(identity,"").trim();addStatSection(statblock,"SENSES & INITIATIVE",profile);
  for(let i=0;i<starts.length;i++)addStatSection(statblock,starts[i].label,core.slice(starts[i].index+starts[i].label.length,starts[i+1]?.index??core.length));
 } else addStatSection(statblock,"STAT BLOCK",core||"Stat block not available for this entry.");
 body.append(statblock);
 if(source.abilities.length){const abilities=document.createElement("section");abilities.className="special-abilities";const heading=document.createElement("h2");heading.textContent="SPECIAL ABILITIES";abilities.append(heading);for(const ability of source.abilities){const card=document.createElement("article");card.className="ability-card";const title=document.createElement("h3");title.textContent=ability.name;const copy=document.createElement("p");addRuleText(copy,normalizeAbilityText(resolvedAbilityText(ability)));card.append(title,copy);abilities.append(card);}body.append(abilities);}
 const lorePeer=source.lore?null:creatures.find(other=>other!==c&&other.archive===c.archive&&other.page===c.page&&other.family===c.family&&sourceParts(other).lore);
 const sharedLore=source.lore||(lorePeer?sourceParts(lorePeer).lore:"");
 const lore=document.createElement("section");lore.className="lore-panel";lore.hidden=true;const loreHeading=document.createElement("h2");loreHeading.textContent="LORE";const loreCopy=document.createElement("p");loreCopy.textContent=formatLoreText(source.lore||sharedLore);lore.append(loreHeading,loreCopy);body.append(lore);
 book.addEventListener("click",()=>{lore.hidden=!lore.hidden;book.setAttribute("aria-expanded",String(!lore.hidden));book.setAttribute("aria-label",lore.hidden?"Show creature lore":"Hide creature lore");book.title=lore.hidden?"Show creature lore":"Hide creature lore";});
}
function navigateToCreature(c) {
 const index=creatures.indexOf(c);
 const url=new URL(window.location.href);url.searchParams.set("creature",String(index));
 history.pushState({creatureDetail:true},"",url);
 openCreature(c);
}
function showCurrentRoute() {
 const routeIndex=new URL(window.location.href).searchParams.get("creature");
 const index=routeIndex!==null&&/^\d+$/.test(routeIndex)?Number(routeIndex):-1;
 if(index>=0&&creatures[index]) { openCreature(creatures[index]); return; }
 detailPage.hidden=true;listPage.hidden=false;document.title="Relic — Starfinder 1E Bestiary";
}
function backToList(event) {
 if(history.state?.creatureDetail){event.preventDefault();history.back();}
}
function showRule(rule) { if(!rule)return;document.querySelector("#rule-name").textContent=rule.name;document.querySelector("#rule-text").textContent=rule.text;ruleDialog.showModal(); }
rowsEl.addEventListener("click",e=>{const tr=e.target.closest("tr[data-id]");if(tr)navigateToCreature(creatures[Number(tr.dataset.id)]);});
rowsEl.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches("tr[data-id]")){e.preventDefault();navigateToCreature(creatures[Number(e.target.dataset.id)]);}});
for(const el of [nameFilter,typeFilter,starshipFilter,minFilter,maxFilter])el.addEventListener("input",render);
document.querySelector("#clear-filters").addEventListener("click",()=>{nameFilter.value="";typeFilter.value="";starshipFilter.value="exclude";minFilter.value="";maxFilter.value="";render();});
document.querySelectorAll("[data-sort]").forEach(button=>button.addEventListener("click",()=>{const key=button.dataset.sort;sort={key,direction:sort.key===key?-sort.direction:1};document.querySelectorAll("[data-sort] span").forEach(x=>x.textContent="");button.querySelector("span").textContent=sort.direction===1?"↑":"↓";render();}));
document.querySelector("#back-to-list").addEventListener("click",backToList);
document.querySelector("#rule-close").addEventListener("click",()=>ruleDialog.close());
window.addEventListener("popstate",showCurrentRoute);
// Universal rules are resolved on demand from the appendix. Clickable references appear as small chips in stat text.
try {
 [creatures,rules] = await Promise.all([fetch("data/starfinder-bestiary.json").then(r=>r.json()),fetch("data/starfinder-universal-rules.json").then(r=>r.json())]);
 indexAbilityReferenceText();
 const types=[...new Set(creatures.map(c=>cleanType(c.type)).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 for(const type of types){const o=document.createElement("option");o.value=type;o.textContent=type;typeFilter.append(o);}
 render();
 showCurrentRoute();
} catch(error) { document.querySelector("#empty-state").hidden=false;document.querySelector("#empty-state p").textContent="The bestiary data could not be loaded."; }
