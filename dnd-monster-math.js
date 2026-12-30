(() => {
function dice(formula) {
 const text=String(formula||'').replace(/\s/g,'');
 if(!/^[\ddD+\-]+$/.test(text)) return null;
 const result={min:0,avg:0,max:0};
 for(const term of text.match(/[+-]?[^+-]+/g)||[]) {
  const d=/^([+-]?)(\d*)d(\d+)$/i.exec(term);
  if(d){const sign=d[1]==='-'?-1:1, n=Number(d[2]||1),sides=Number(d[3]);if(sign<0){result.min-=n*sides;result.max-=n;}else{result.min+=n;result.max+=n*sides;}result.avg+=sign*n*(sides+1)/2;}
  else {const n=Number(term);if(!Number.isFinite(n))return null;for(const k of Object.keys(result))result[k]+=n;}
 }
 return result;
}
const text=x=>typeof x==='string'?x:Array.isArray(x)?x.map(text).join(' '):x&&typeof x==='object'?Object.values(x).map(text).join(' '):'';
function actionDamage(action){
 // The first hit/failure describes the primary damage. Stop before alternate outcomes and later turns.
 let s=text(action.entries); const marker=s.search(/\{@h\}|\{@actSaveFail\}/i); if(marker>=0)s=s.slice(marker);
 s=s.split(/\{@(?:hom|actSaveSuccess)\}|\b(?:or|instead|at the start of|at the end of|on each of|if the target|if it|if the creature|until the)\b/i)[0];
 const rolls=[...s.matchAll(/(?:(\d+)\s*\()?\{@damage\s+([^}|]+)[^}]*\}/gi)];if(!rolls.length)return null;
 let sum={min:0,avg:0,max:0};for(const roll of rolls){const d=dice(roll[2]);if(!d)return null;sum.min+=d.min;sum.avg+=roll[1]?Number(roll[1]):d.avg;sum.max+=d.max;}return sum;
}
const numbers={one:1,two:2,three:3,four:4,five:5,six:6};
function damage(m){
 const actions=m.action||[],multi=actions.find(a=>/^multiattack$/i.test(a.name||''));
 const candidates=actions.filter(a=>a!==multi).map(a=>({name:a.name||'',value:actionDamage(a)})).filter(a=>a.value);
 if(!candidates.length)return null;
 if(!multi)return candidates.sort((a,b)=>b.value.avg-a.value.avg)[0].value;
 const desc=text(multi.entries).replace(/\{@[^}]+\}/g,'').split(/\b(?:it can replace|the [^.]+ can replace|he can replace|she can replace)\b/i)[0];
 const count='(one|two|three|four|five|six|\\d+)';const named=[];
 for(const a of candidates){const escaped=a.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');const re=new RegExp('\\b'+count+'\\s+(?:attacks?\\s+with\\s+(?:its |its? )?|(?:with\\s+its\\s+)?)'+escaped+'\\s+attacks?\\b','i');const match=re.exec(desc);if(match)named.push({n:numbers[match[1].toLowerCase()]||Number(match[1]),value:a.value});}
 if(named.length){const total={min:0,avg:0,max:0};for(const {n,value} of named)for(const k of Object.keys(total))total[k]+=n*value[k];return total;}
 const general=new RegExp('makes\\s+'+count+'\\s+attacks?[^.]*?using\\s+(.+?)\\s+in any combination','i').exec(desc);
 if(general){const possible=candidates.filter(a=>general[2].toLowerCase().includes(a.name.toLowerCase()));if(possible.length){const n=numbers[general[1].toLowerCase()]||Number(general[1]), best=possible.sort((a,b)=>b.value.avg-a.value.avg)[0].value;return {min:n*best.min,avg:n*best.avg,max:n*best.max};}}
 return null;
}
window.dndMonsterMath={dice,damage,actionDamage};
})();
