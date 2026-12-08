// Shared stat block formatting for the bestiary and encounter builder.
const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const statLabels=["Spell-Like Abilities","Defensive Abilities","Offensive Abilities","Other Abilities","Special Abilities","Fast Healing","Regeneration","Organization","Environment","Languages","Weaknesses","Immunities","Resistances","Vulnerabilities","Perception","Senses","Skills","Speed","Multiattack","Melee","Ranged","Fort","Ref","Will","Init","EAC","KAC","AC","HP","DR","SR","Aura","Space","Reach","Feats","Gear"];
const statLabelPattern=new RegExp(`(^|[;\\n])(\\s*)(${statLabels.sort((a,b)=>b.length-a.length).map(escapeRegExp).join("|")})(?=\\s|:)`,"gim");
export function formatStatListBreaks(text) {
 const matches=[...text.matchAll(statLabelPattern)];
 let result="",cursor=0;
 for(let i=0;i<matches.length;i++) {
  const match=matches[i];
  if(!/^(?:melee|ranged|gear|organization)$/i.test(match[3]))continue;
  const start=match.index+match[0].length,end=matches[i+1]?.index??text.length;
  result+=text.slice(cursor,start)+text.slice(start,end).replace(/\s*\n\s*/g," ").replace(/,(?!\d{3}\b)\s*/g,",\n");
  cursor=end;
 }
 return result+text.slice(cursor);
}
function addStatCopy(parent,text,addRuleText) {
 let cursor=0;
 for(const match of text.matchAll(statLabelPattern)) {
  if(match.index>cursor)addRuleText(parent,text.slice(cursor,match.index));
  parent.append(document.createTextNode(`${match[1]}${match[2]}`));const label=document.createElement("strong");label.textContent=match[3];parent.append(label);cursor=match.index+match[0].length;
 }
 if(cursor<text.length)addRuleText(parent,text.slice(cursor));
}
export function addStatSection(parent,title,text,addRuleText = (node,value) => { node.append(document.createTextNode(value)); }) {
 if(!text.trim())return;
 const section=document.createElement("section");section.className="stat-section";
 const heading=document.createElement("h2");heading.textContent=title;section.append(heading);
 let copy=formatStatListBreaks(text.trim()),tableData=null,tableAfter=false;
 if(title==="STATISTICS") {
  const scores=copy.match(/Str\s+([^;\n]+);\s*Dex\s+([^;\n]+);\s*Con\s+([^;\n]+);\s*Int\s+([^;\n]+);\s*Wis\s+([^;\n]+);\s*Cha\s+([^;\n]+)/i);
  if(scores){tableData={labels:["Str","Dex","Con","Int","Wis","Cha"],values:scores.slice(1)};copy=copy.replace(scores[0],"").trim();}
 }
 if(title==="DEFENSE") {
  const saves=copy.match(/Fort\s+([+−-]\d+)\s*;\s*Ref\s+([+−-]\d+)\s*;\s*Will\s+([+−-]\d+)/i);
  if(saves){tableData={labels:["Fort","Ref","Will"],values:saves.slice(1)};copy=copy.replace(saves[0],"").trim();tableAfter=true;}
 }
 const addTable=()=>{if(!tableData)return;const table=document.createElement("table");table.className="stat-value-table";const labels=document.createElement("tr"),values=document.createElement("tr");for(const label of tableData.labels){const cell=document.createElement("th");cell.scope="col";cell.textContent=label;labels.append(cell);}for(const value of tableData.values){const cell=document.createElement("td");cell.textContent=value.trim();values.append(cell);}table.append(labels,values);section.append(table);};
 const content=document.createElement("div");content.className="stat-section-copy";if(tableData&&!tableAfter)addTable();if(copy)addStatCopy(content,copy,addRuleText);if(copy)section.append(content);if(tableData&&tableAfter)addTable();parent.append(section);
}
