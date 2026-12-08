// Shared stat-block extraction adapted from the Starfinder bestiary.
import { stripStatPageFurniture } from './starfinder-page-furniture.js';
export function createSourceParts(creatureOverrides, classes) {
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
function loreContinuationAfterRacialTraits(tail) {
 const section=tail.search(/\n\s*RACIAL TRAITS\b/i);
 if(section<0)return "";
 const after=tail.slice(section);
 const labels=[...after.matchAll(/(?:^|\n)\s*[A-Z][A-Za-z’' -]{1,45}:\s*/g)];
 const lastLabel=labels.at(-1);
 if(!lastLabel)return "";
 const start=lastLabel.index+lastLabel[0].length;
 const content=after.slice(start);
 const lines=content.split(/\r?\n/);
 let offset=0;
 for(let i=1;i<lines.length;i++) {
  const previous=lines[i-1].trim(),next=lines[i].trim();
  const nextOffset=offset+lines[i-1].length+1;
  if(/[.!?][”’"')\]]?$/.test(previous)&&/^[a-z]/.test(next)) {
   let candidate=content.slice(nextOffset).trim();
   const end=candidate.search(/\n\s*(?:RACIAL TRAITS|APPENDIX|ALIEN ARCHIVE|UNIVERSAL CREATURE RULES|CREATING MONSTERS|SUMMONING CREATURES|SIMPLE TEMPLATE GRAFTS|\d{1,3}\s*\n)/i);
   if(end>0)candidate=candidate.slice(0,end).trim();
   const sentences=(candidate.match(/[.!?](?=\s|$)/g)||[]).length;
   if(candidate.length>180&&sentences>=3)return candidate;
  }
  offset=nextOffset;
 }
 return "";
}
function stripLorePageFurniture(text,family) {
 const sectionHeadings=/UNIVERSAL\s+CREATURE\s+RULES|CREATING\s+MONSTERS\s+AND\s+OTHER\s+NPCS|SUMMONING\s+CREATURES|SIMPLE\s+TEMPLATE\s+GRAFTS/gi;
 return text.replace(/^\s*\d{1,3}\s*$/gm,"")
  .replace(/^\s*ALIEN ARCHIVE(?:\s+\d+)?\s*$/gim,"")
  .replace(/^\s*APPENDIX\s*[1-4]:?\s*$/gim,"")
  .replace(sectionHeadings,"")
  .replace(new RegExp(`^\\s*${escapeRegExp(family)}\\s*$`,"gim"),"")
  .replace(/([^\n.!?])\n(?:[ \t]*\n)+(?=[a-z])/g,"$1\n");
}
function sourceParts(c) {
 if(c.source)return{core:stripStatPageFurniture(c.core||""),abilities:c.abilities,lore:c.lore||"",className:c.className||null};
 const override=creatureOverrides.find(item=>item.archive===c.archive&&item.page===c.page&&item.name===c.name);
 if(override)return{core:stripStatPageFurniture(override.core),abilities:override.abilities,lore:override.lore||"",className:null};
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
  if(typeIndex>=0) {
   const headerLabel=text.slice(after,typeIndex).trim();
   const className=classes.find(item=>new RegExp(`\\b${escapeRegExp(item.name)}\\b`,"i").test(headerLabel))?.name||null;
   candidates.push({typeIndex,headerEnd:after,score:exact?2:1,className});
  }
 }
 candidates.sort((a,b)=>b.score-a.score||a.typeIndex-b.typeIndex);
 let start=candidates[0]?.typeIndex??-1;
 if(start<0) {
  const xpRe=new RegExp(`(?:C\\s*R|CR)\\s*${cr}\\s*\\r?\\n\\s*XP\\s*${xp}\\s*`,"ig");
  for(const m of text.matchAll(xpRe)) {const typeIndex=typeAfter(m.index+m[0].length);if(typeIndex>=0){start=typeIndex;break;}}
 }
 if(start<0)return{core:"",abilities:"",lore:"",className:null};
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
    if(!abilities.some(ability=>ability.name.toLowerCase()===m[1].trim().toLowerCase()))abilities.push({name:m[1].trim(),text:description});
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
  let tail=stripLorePageFurniture(text.slice(m.index+m[0].length),c.family||c.name);
  const racialTraits=tail.search(/\n\s*RACIAL TRAITS\b/i);
  if(racialTraits>180) {
   const continuation=loreContinuationAfterRacialTraits(tail);
   tail=tail.slice(0,racialTraits).trimEnd()+(continuation?`\n${continuation}`:"");
  }
  const end=tail.search(/\n\s*(?:APPENDIX|ALIEN ARCHIVE|UNIVERSAL CREATURE RULES|CREATING MONSTERS|SUMMONING CREATURES|SIMPLE TEMPLATE GRAFTS|\d{1,3}\s*\nALIEN ARCHIVE)/i);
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
 return{core:stripStatPageFurniture(text.slice(start,coreEnd)),abilities,lore,className:candidates[0]?.className||null};
}

return sourceParts;
}
