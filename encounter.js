import { createSourceParts } from './starfinder-statblocks.js';
import { addStatSection } from './starfinder-stat-display.js';
import { createResolvedSourceParts } from './starfinder-ability-references.js';

import { XP, bands, budget, difficulty, crValue } from './encounter-rules.js';
import { obsidianUri, encounterMarkdown } from './obsidian-export.js';
const files=['bestiary','interstellar-species','pact-worlds','aeon-throne','attack-of-the-swarm','signal-of-screams','devastation-ark','threefold-conspiracy','dawn-of-flame','drift-hackers','dead-suns','fly-free-or-die','horizons-of-the-vast','drift-crashers','mechageddon','scoured-stars'];
const $=s=>document.querySelector(s), number=n=>n.toLocaleString('en-US');
let creatures=[], parts, encounter=[], player=false, focus=0;
const key=c=>[c.source||`Alien Archive ${c.archive||1}`,c.page,c.name,c.cr].join('|');
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
function state(){return {apl:+$('#apl').value,party:+$('#party').value,creatures:encounter.map(e=>({id:key(e.creature),count:e.count}))};}
function save(){const url=new URL(location.href);url.searchParams.set('state',btoa(unescape(encodeURIComponent(JSON.stringify(state())))));history.replaceState(null,'',url);}
function restore(){try{const raw=new URL(location.href).searchParams.get('state');if(!raw)return;const s=JSON.parse(decodeURIComponent(escape(atob(raw))));$('#apl').value=clamp(s.apl,1,25,5);$('#party').value=clamp(s.party,1,12,4);for(const item of Array.isArray(s.creatures)?s.creatures:[]){const c=creatures.find(x=>key(x)===item.id);if(c&&!encounter.some(e=>e.creature===c))encounter.push({creature:c,count:clamp(item.count,1,999,1),collapsed:false});}}catch{ $('#status').textContent='The encounter link could not be read.'; }}
function clamp(n,min,max,fallback){return Number.isFinite(+n)?Math.max(min,Math.min(max,Math.round(+n))):fallback;}
function total(){return encounter.reduce((sum,e)=>sum+(XP[e.creature.cr]||0)*e.count,0)}
function renderSummary(){const apl=+$('#apl').value,party=+$('#party').value,xp=total(),diff=difficulty(xp,apl);$('#xp-summary').textContent=`${number(xp)} XP · ${diff}${xp?` · ${number(Math.round(xp/(party<=3?3:party<=5?4:6)))} XP / player`:''}`;$('#bands').replaceChildren(...bands.map((name,i)=>make('div',`band${diff===name?' active':''}`,`${name} · ${number(budget(apl,i-1))} XP`)));$('#progress-fill').style.width=`${Math.min(100,xp/budget(apl,3)*100)}%`;$('#creature-count').textContent=`(${encounter.reduce((s,e)=>s+e.count,0)})`;}
function renderResults(){const q=$('#search').value.trim().toLocaleLowerCase(),min=$('#min').value===''?0:+$('#min').value,max=$('#max').value===''?25:+$('#max').value;const found=creatures.filter(c=>!c.tier&&!/starship/i.test(c.type||'')&&XP[c.cr]&&c.name.toLocaleLowerCase().includes(q)&&crValue(c.cr)>=min&&crValue(c.cr)<=max);$('#result-count').textContent=`${number(found.length)} results${found.length>200?' · showing first 200':''}`;$('#results').replaceChildren(...found.slice(0,200).map(c=>{const b=make('button','result');b.type='button';b.append(make('span','',c.name),make('small','',`CR ${c.cr} · ${c.source||`Alien Archive ${c.archive||1}`}`));b.onclick=()=>{const e=encounter.find(x=>x.creature===c);if(e)e.count++;else encounter.push({creature:c,count:1,collapsed:false});render();};return b;}));}
function renderCreatureDetails(c, entry) {
 const source=parts(c), core=source.core||'', body=make('div','card-body');
 const meta=make('div','dialog-meta');
 for(const value of [`CR ${c.cr}`,`${number(XP[c.cr])} XP EACH`,c.type,`${c.source||`Alien Archive ${c.archive||1}`} · P. ${c.page}`].filter(Boolean))meta.append(make('span','detail-chip',value.toUpperCase()));
 body.append(meta);
 const art=make('div','art-placeholder');
 const placeholder=()=>{art.replaceChildren();art.classList.remove('has-artwork');art.textContent='Artwork · Coming soon';art.setAttribute('role','img');art.setAttribute('aria-label','Creature artwork coming soon');};
 if(c.artwork){const img=make('img','creature-art');img.src=c.artwork;img.alt=`${c.name} artwork`;img.addEventListener('error',placeholder,{once:true});art.classList.add('has-artwork');art.append(img);}else placeholder();
 body.append(art);
 const block=make('div','formatted-statblock'), top=make('div','statblock-topline');
 top.append(make('span','statblock-cr',`CR ${c.cr}`),make('span','statblock-xp',`XP ${number(XP[c.cr])}`));
 const book=make('button','lore-toggle','📖');book.type='button';book.title='Show or hide creature lore';book.setAttribute('aria-label','Show creature lore');book.setAttribute('aria-expanded',String(Boolean(entry.loreOpen)));top.append(book);block.append(top);
 const identity=core.match(/(?:LG|NG|CG|LN|N|CN|LE|NE|CE)\s+(?:Fine|Diminutive|Tiny|Small|Medium|Large|Huge|Gargantuan|Colossal)\s+[^\n]+/i)?.[0]||c.type||'';
 block.append(make('div','statblock-identity',identity));
 const boundaries=['DEFENSE','OFFENSE','STATISTICS','ECOLOGY'].map(label=>({label,index:core.indexOf(label)})).filter(item=>item.index>=0).sort((a,b)=>a.index-b.index);
 if(boundaries.length){addStatSection(block,'SENSES & INITIATIVE',core.slice(0,boundaries[0].index).replace(identity,'').trim());for(let i=0;i<boundaries.length;i++)addStatSection(block,boundaries[i].label,core.slice(boundaries[i].index+boundaries[i].label.length,boundaries[i+1]?.index??core.length));}
 else addStatSection(block,'STAT BLOCK',core||'Stat block not available for this entry.');
 body.append(block);
 if(Array.isArray(source.abilities)&&source.abilities.length){const abilities=make('section','special-abilities');abilities.append(make('h2','','SPECIAL ABILITIES'));for(const ability of source.abilities){const card=make('article','ability-card');card.append(make('h3','',ability.name),make('p','',String(ability.text||'').replace(/\s*\n\s*/g,' ')));abilities.append(card);}body.append(abilities);}
 const peer=source.lore?null:creatures.find(other=>other!==c&&other.source===c.source&&other.archive===c.archive&&other.page===c.page&&other.family===c.family&&parts(other).lore);
 const lore=make('section','lore-panel');lore.hidden=!entry.loreOpen;lore.append(make('h2','','LORE'),make('p','',source.lore||(peer?parts(peer).lore:'Lore is not available for this creature.')));body.append(lore);
 book.onclick=()=>{entry.loreOpen=!entry.loreOpen;lore.hidden=!entry.loreOpen;book.setAttribute('aria-expanded',String(entry.loreOpen));book.setAttribute('aria-label',entry.loreOpen?'Hide creature lore':'Show creature lore');};
 const link=make('a','detail-link','Open full bestiary entry');link.href=`starfinder.html?creature=${creatures.indexOf(c)}`;body.append(link);return body;
}
function renderCards(){
 const container=$('#cards');
 if(!encounter.length){container.replaceChildren(make('p','', 'Add creatures from the list to build an encounter.'));$('#player-nav').replaceChildren();return;}
 container.replaceChildren(...encounter.map((e,i)=>{
  const c=e.creature,card=make('article','card');card.id=`creature-${i}`;
  const head=make('div','card-head'),title=make('h3','',`${e.count} × ${c.name} · CR ${c.cr}`),controls=make('div','card-controls');
  for(const [label,action] of [['−',()=>{if(--e.count===0)encounter.splice(i,1)}],['+',()=>e.count++],['Remove',()=>encounter.splice(i,1)], [e.collapsed?'Expand':'Collapse',()=>e.collapsed=!e.collapsed]]){const b=make('button','',label);b.type='button';b.setAttribute('aria-label',`${label} ${c.name}`);b.onclick=()=>{action();render()};controls.append(b);}
  head.append(title,controls);card.append(head);if(!e.collapsed||player)card.append(renderCreatureDetails(c,e));return card;
 }));
 $('#player-nav').replaceChildren(...encounter.map((e,i)=>{const b=make('button','player-link',`${e.creature.name} · CR ${e.creature.cr} ×${e.count}`);b.onclick=()=>jump(i);return b;}));
}
function jump(i){focus=Math.max(0,Math.min(encounter.length-1,i));document.getElementById(`creature-${focus}`)?.scrollIntoView({behavior:'smooth',block:'start'});}
function render(){renderSummary();renderResults();renderCards();save()}
function markdown(){return encounterMarkdown(state(), encounter, parts);}
async function copy(text,success){try{await navigator.clipboard.writeText(text);$('#status').textContent=success}catch{$('#status').textContent='Clipboard unavailable. Please use a secure browser context.'}}
for(const id of ['search','min','max'])$(`#${id}`).addEventListener('input',renderResults);
for(const [id,max,def] of [['apl',25,5],['party',12,4]])$(`#${id}`).addEventListener('change',e=>{e.target.value=clamp(e.target.value,1,max,def);render()});
$('#mode').onclick=()=>{player=!player;document.querySelector('.encounter-page').classList.toggle('player',player);$('#mode').textContent=player?'Builder mode':'Player mode';renderCards()};
$('#clear').onclick=()=>{encounter=[];render()};$('#share').onclick=()=>{save();copy(location.href,'Encounter link copied.')};$('#export').onclick=()=>{if(!encounter.length){$('#status').textContent='Add at least one creature before exporting.';return;}$('#obsidian-open').hidden=true;$('#obsidian-status').textContent='';$('#obsidian-dialog').showModal();};
$('#obsidian-cancel').onclick=()=>$('#obsidian-dialog').close();
$('#obsidian-form').addEventListener('input',()=>{$('#obsidian-open').hidden=true;$('#obsidian-status').textContent='';});
$('#obsidian-form').addEventListener('submit',async e=>{e.preventDefault();const vault=$('#obsidian-vault').value.trim(),file=$('#obsidian-file').value.trim();if(!vault||!file){$('#obsidian-status').textContent='Enter a vault name and note path.';return;}try{await navigator.clipboard.writeText(markdown());$('#obsidian-open').href=obsidianUri(vault,file);$('#obsidian-open').hidden=false;$('#obsidian-status').textContent='Encounter copied. Select Open in Obsidian and allow the browser to open the app. Keep the clipboard unchanged until the note opens.';}catch{$('#obsidian-status').textContent='Clipboard access failed. Allow clipboard access and use a secure browser context (HTTPS or localhost).';}});
window.addEventListener('keydown',e=>{if(!player||!encounter.length||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();jump(focus+(e.key==='ArrowDown'?1:-1));}});
try{const responses=await Promise.all([...files.map(f=>fetch(`data/starfinder-${f}.json`)),fetch('data/starfinder-creature-overrides.json'),fetch('data/starfinder-classes.json'),fetch('data/starfinder-ability-reference-extras.json')]);if(responses.some(r=>!r.ok))throw Error('Data unavailable');const data=await Promise.all(responses.map(r=>r.json()));creatures=data.slice(0,files.length).flat();parts=createResolvedSourceParts(createSourceParts(data[files.length],data[files.length+1]),creatures,data[files.length+2]);restore();render();}catch(error){$('#result-count').textContent='Creature data could not be loaded. Please reload the page.';console.error(error)}
