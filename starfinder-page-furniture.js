// Remove printed page headers while retaining the stat block on either side.
export function stripStatPageFurniture(text) {
 const lines=text.split(/\r?\n/), remove=new Set();
 const furniture=/^(?:APPENDIX(?:\s*\d+:?)?|UNIVERSAL|CREATURE|RULES|SIMPLE|TEMPLATE|GRAFTS|SUMMONING|CREATURES|CREATING|MONSTERS AND|OTHER NPCS|Overview|[A-Z]-[A-Z]|S|SPecieS|GrAfTS|APPenDixeS)$/i;
 const statHeading=/^(?:DEFENSE|OFFENSE|STATISTICS|ECOLOGY|SPECIAL ABILITIES|RACIAL TRAITS)$/i;
 for(let i=0;i<lines.length;i++) {
  if(!/^\s*ALIEN ARCHIVE(?:\s+\d+)?\s*$/i.test(lines[i]))continue;
  remove.add(i);
  if(i>0&&/^\s*\d{1,3}\s*$/.test(lines[i-1]))remove.add(i-1);
  let j=i+1;
  if(j<lines.length&&/^\s*\d{1,3}\s*$/.test(lines[j]))remove.add(j++);
  for(;j<lines.length;j++) {
   const line=lines[j].trim();
   if(!line){remove.add(j);continue;}
   if(furniture.test(line)||/^APPenDixeS[A-Z]/.test(line)){remove.add(j);continue;}
   if(!statHeading.test(line)&&/^[A-Z][A-Z ,’'/-]{2,}$/.test(line)){remove.add(j);continue;}
   break;
  }
 }
 return lines.filter((_,i)=>!remove.has(i)).join('\n').replace(/\n{3,}/g,'\n\n').trim();
}
