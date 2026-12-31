const attributes = ['Strength','Constitution','Dexterity','Intelligence','Perception','Willpower'];
const costs = {8:0,10:1,12:2,14:3,16:5,18:10,20:15};
const profiles = {
  streets:{physical:{die:10,attack:2,ep:0,cp:2,edges:[0,1,2,4],finance:'Moderate',ways:'Choose three common Ways from ranged weapons, melee, danger, investigation, physical prowess, mechanic, piloting and survival.'},specialized:{die:6,attack:0,ep:0,cp:4,edges:[3,4,5],finance:'Well-off',ways:'Choose four common Ways from silver, arts, corporations, speech, investigation, medicine, piloting, psychology and science.'},flexible:{die:8,attack:1,ep:2,cp:2,edges:[0,1,2,3,4,5],finance:'Moderate',ways:'Choose three common Ways from ranged weapons, corporations, danger, investigation, escape, physical prowess, stealth and Jack of all trades.'}},
  shadows:{physical:{die:12,attack:2,ep:2,cp:4,edges:[0,1,2,4],finance:'Well-off',ways:'Choose one eligible Way of shadows, one common Way of your choice and two common Ways from the profile list (core book p. 34).'},specialized:{die:8,attack:0,ep:2,cp:6,edges:[3,4,5],finance:'Well-off',ways:'Choose one eligible Way of shadows and four common Ways as described on p. 34.'},flexible:{die:10,attack:1,ep:4,cp:4,edges:[0,1,2,3,4,5],finance:'Well-off',ways:'Choose one Way of shadows, one common Way of your choice and two eligible common Ways (p. 35).'}},
  wonders:{physical:{die:12,attack:3,ep:2,cp:4,edges:[0,1,2,4],finance:'Well-off',ways:'Choose one eligible Way of wonders, one common Way of your choice and one eligible common Way (pp. 36–37).'},specialized:{die:8,attack:1,ep:2,cp:6,edges:[3,4,5],finance:'Moderate',ways:'Choose one eligible Way of wonders, one common Way of your choice and three eligible common Ways (p. 37).'},flexible:{die:10,attack:2,ep:2,cp:6,edges:[0,1,2,3,4,5],finance:'Moderate',ways:'Choose one Way of wonders, one common Way of your choice and one eligible common Way (p. 37).'}}
};
const key='relic-batman-character-v1';
const initial=()=>({version:1,name:'',identity:'',mode:'streets',profile:'physical',trait:'',traitEffect:'',disadvantage1:'',disadvantage2:'',disadvantageEffects:'',finances:'',budget:16,edge:'Strength',scores:Object.fromEntries(attributes.map(a=>[a,8])),adjustments:Object.fromEntries(attributes.map(a=>[a,0])),maBase:2,raBase:0,saBase:0,saAttribute:'Strength',defBonus:0,initPenalty:0,damageReduction:'',temporaryDD:'',ethics:{Order:0,Anarchy:0,Justice:0,Crime:0},ways:Array.from({length:7},()=>({name:'',capacities:['','','','','']})),cpSpent:0,meleeWeapons:'',rangedWeapons:'',equipment:'',languages:'',background:'',levels:[]});
let c;
try {const saved=JSON.parse(localStorage.getItem(key)); c=saved?.version===1?saved:initial()} catch {c=initial()}
const $=s=>document.querySelector(s);
const number=v=>Number(v)||0;
const mod=n=>Math.floor((number(n)-10)/2);
c.adjustments ||= Object.fromEntries(attributes.map(a=>[a,0]));
const score=a=>number(c.scores[a])+number(c.adjustments[a])+window.BATMAN_CREATOR_RULES.characteristicBonus(c,a)+(c.disadvantage1==='Stupidity'||c.disadvantage2==='Stupidity'?a==='Intelligence'?-2:0:0)+([c.disadvantage1,c.disadvantage2].includes('Weakness')&&c.weaknessAttribute===a?-2:0);
const signed=n=>n>=0?`+${n}`:`${n}`;
const profile=()=>profiles[c.mode][c.profile];
const save=()=>localStorage.setItem(key,JSON.stringify(c));
function clean(s){return String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))}
function wayOptions(selected,index){
 const allowed=window.BATMAN_WAYS.filter(w=>window.BATMAN_CREATOR_RULES.eligible(c,w,index));
 const groups=['common','superior common','shadows','superior shadows','wonders'];
 let html='<option value="">Choose a Way</option>';
 if(selected&&!allowed.some(w=>w.name===selected))html+=`<option value="${clean(selected)}" selected>${clean(selected)} (saved; check eligibility)</option>`;
 for(const g of groups){const options=allowed.filter(w=>w.category===g);if(options.length)html+=`<optgroup label="${clean(g)}${g.startsWith('superior')?' - prerequisites apply':''}">${options.map(w=>`<option value="${clean(w.name)}" ${w.name===selected?'selected':''}>${clean(w.name)} - p. ${w.page}</option>`).join('')}</optgroup>`}return html;
}
function choiceOptions(catalog,selected,emptyLabel){
 let out=`<option value="">${clean(emptyLabel)}</option>`;
 if(selected&&!catalog[selected])out+=`<option value="${clean(selected)}" selected>${clean(selected)} (saved; select a listed option)</option>`;
 return out+Object.keys(catalog).map(name=>`<option value="${clean(name)}" ${name===selected?'selected':''}>${clean(name)}</option>`).join('');
}
function renderTraits(){
 for(const field of ['trait','disadvantage1','disadvantage2']){
  const select=$(`[data-field="${field}"]`);select.innerHTML=choiceOptions(field==='trait'?window.BATMAN_TRAITS:window.BATMAN_DISADVANTAGES,c[field],field==='trait'?'Choose a Trait':'None');
 }
 const previous=new Map([...document.querySelectorAll('#selected-trait-details .choice-description')].map(node=>[node.dataset.choiceField,{name:node.dataset.name,open:node.open}]));
 const descriptions=[['trait','Trait',window.BATMAN_TRAITS],['disadvantage1','Disadvantage',window.BATMAN_DISADVANTAGES],['disadvantage2','Disadvantage',window.BATMAN_DISADVANTAGES]].filter(([field,,catalog])=>catalog[c[field]]);
 $('#selected-trait-details').innerHTML=descriptions.map(([field,label,catalog])=>{const name=c[field],old=previous.get(field),open=old?.name===name?old.open:true;return `<details class="choice-description" data-choice-field="${field}" data-name="${clean(name)}" ${open?'open':''}><summary>${clean(label)}: ${clean(name)}</summary><p>${clean(catalog[name])}</p></details>`}).join('');
 $('#weakness-field').hidden=![c.disadvantage1,c.disadvantage2].includes('Weakness');
}
function renderWays(){
 const expanded=new Set([...document.querySelectorAll('#ways .ability-card[open]')].map(node=>node.dataset.abilityId));
 const slots=window.BATMAN_CREATOR_RULES.slotRules(c),level=c.levels.length+1;
 $('#ways').innerHTML=c.ways.map((w,i)=>{
  const entry=window.BATMAN_CREATOR_RULES.lookup(w.name);const abilities=entry?.abilities||[];const isWonder=entry?.category==='wonders';const extra=number(w.extraLevels);const count=w.capacities.filter(Boolean).length+extra;
  const saved=w.capacities.filter((v,j)=>v&&v!==abilities[j]?.name);
  return `<div class="way"><label>Way ${i+1} <span class="way-slot">${i<slots.length?'Initial profile choice':'Additional Way'}</span><select data-way="${i}" data-part="name">${wayOptions(w.name,i)}</select></label>
   ${entry?`<div class="way-description"><p><strong>${clean(entry.name)}</strong> · ${clean(entry.category)}${isWonder?` · current level ${count}`:''}</p>${entry.prerequisite?`<p><strong>Prerequisites:</strong> ${clean(entry.prerequisite)}</p>`:''}
   ${entry.category.startsWith('superior')&&window.BATMAN_CREATOR_RULES.prerequisite(c,entry).story?`<label class="check-row"><input type="checkbox" data-way="${i}" data-part="prerequisiteConfirmed" ${w.prerequisiteConfirmed?'checked':''}> The GM has approved this story prerequisite.</label>`:''}
   ${['Way of corporations','Way of science'].includes(entry.name)?`<label>Specialty or organization<input data-way="${i}" data-part="specialty" value="${clean(w.specialty||'')}"></label>`:''}
   <div class="ability-list">${abilities.map((a,j)=>{
      const checked=!!w.capacities[j];const cost=entry.category==='common'&&i<slots.length&&j<2?1:2;const spec=window.BATMAN_CREATOR_RULES.choiceSpec(w.name,j),choices=w.statChoices?.[j]||[],noteRequired=window.BATMAN_CREATOR_RULES.requiredNote(w.name,j);
      return `<details class="ability-card" data-ability-id="${i}-${j}"><summary><span>${isWonder?'Power':`Level ${a.level}`} · ${clean(a.name)} ${a.mandatory?'(obligatory)':''}</span><small>${cost} CP · ${clean(a.type)}</small></summary><p>${clean(a.description)}</p><label class="check-row"><input type="checkbox" data-way="${i}" data-ability="${j}" ${checked?'checked':''}> Acquire ${clean(a.name)}</label>${isWonder?`<label class="check-row"><input type="checkbox" data-way="${i}" data-augment="${j}" ${(w.augmented||[])[j]?'checked':''}> Augmented Power Capacity (+2 CP; requires Way level 5)</label>`:''}${w.name==='Way of the jack of all trades'&&j===0?`<label class="ability-notes">Borrowed common Way<select data-way="${i}" data-part="jackWay"><option value="">Choose a common Way</option>${window.BATMAN_WAYS.filter(x=>x.category==='common'&&!['Way of silver','Way of the jack of all trades'].includes(x.name)).map(x=>`<option value="${clean(x.name)}" ${w.jackWay===x.name?'selected':''}>${clean(x.name)} — ${clean(x.abilities[0].name)}</option>`).join('')}</select></label>${w.jackWay?`<p><strong>${clean(window.BATMAN_CREATOR_RULES.lookup(w.jackWay)?.abilities[0].name||'')}</strong>: ${clean(window.BATMAN_CREATOR_RULES.lookup(w.jackWay)?.abilities[0].description||'')}</p>`:''}${(['Way of science','Way of corporations'].includes(w.jackWay)||window.BATMAN_CREATOR_RULES.requiredNote(w.jackWay,0))?`<label class="ability-notes">Borrowed specialty or organization<input data-way="${i}" data-part="jackSpecialty" value="${clean(w.jackSpecialty||'')}"></label>`:''}`:''}<label class="ability-notes">${noteRequired?`Required: ${clean(noteRequired)}`:'Your choice or notes, if applicable'}<input data-way="${i}" data-note-ability="${j}" value="${clean(w.abilityNotes?.[j]||'')}" placeholder="e.g. chosen specialty or weapon"></label>${w.name==='Way of physical prowess'&&j===1?`<label class="ability-notes">Sporting benefit<select data-way="${i}" data-part="sportStat"><option value="">Choose the associated benefit</option>${['Strength','Constitution','Dexterity','Melee attack','Ranged attack'].map(a=>`<option value="${a}" ${w.sportStat===a?'selected':''}>${a}</option>`).join('')}</select></label>`:''}${spec?`<div class="grid choice-stats">${Array.from({length:spec.count},(_,k)=>`<label>Characteristic ${k+1}<select data-way="${i}" data-stat-ability="${j}" data-stat-index="${k}"><option value="">Choose one</option>${spec.options.map(a=>`<option value="${a}" ${choices[k]===a?'selected':''}>${a}</option>`).join('')}</select></label>`).join('')}</div>`:''}</details>`
   }).join('')}</div>${isWonder?`<label>Additional Wonder levels without capacities (2 CP each)<input type="number" min="0" max="5" data-way="${i}" data-part="extraLevels" value="${extra}"></label>`:''}</div>`:''}
   ${saved.length?`<p class="validation-warning">Saved custom capacity text is preserved, but does not match the catalog: ${clean(saved.join('; '))}. Select the correct capacities to replace it.</p>`:''}</div>`;
 }).join('');
 for(const id of expanded){const node=document.querySelector(`#ways .ability-card[data-ability-id="${id}"]`);if(node)node.open=true}
}
function initialize(){
  c.adjustments ||= Object.fromEntries(attributes.map(a=>[a,0]));c.weaknessAttribute ||= '';
  for(const el of document.querySelectorAll('[data-field]')) el.value=c[el.dataset.field]??'';
  renderTraits();
  $('#scores').innerHTML=attributes.map(a=>`<div><label>${a}<select data-score="${a}">${Object.keys(costs).filter(v=>c.mode!=='streets'||+v<=18||+c.scores[a]===+v).map(v=>`<option value="${v}" ${+c.scores[a]===+v?'selected':''}>${v} (${signed(mod(v))}) · ${costs[v]} points</option>`).join('')}</select></label><label>Other adjustment<input type="number" data-adjustment="${a}" value="${number(c.adjustments[a])}"></label><small data-final-score="${a}" class="final-score"></small></div>`).join('');
  $('#ethics').innerHTML=Object.entries(c.ethics).map(([k,v])=>`<label>${k}<input data-ethics="${k}" type="number" min="0" max="5" value="${number(v)}"></label>`).join('');
  renderWays();
  const edges=profile().edges.map(i=>attributes[i]);
  $('[data-field="edge"]').innerHTML=(c.edge&&!edges.includes(c.edge)?`<option selected value="${clean(c.edge)}">${clean(c.edge)} (saved; not allowed for profile)</option>`:'')+edges.map(a=>`<option ${a===c.edge?'selected':''}>${a}</option>`).join('');
  $('[data-field="saAttribute"]').innerHTML=attributes.map(a=>`<option ${a===c.saAttribute?'selected':''}>${a}</option>`).join('');
  $('[data-field="weaknessAttribute"]').value=c.weaknessAttribute;update();
}

function renderValidation(){
 const issues=window.BATMAN_CREATOR_RULES.validate(c,profiles);const target=$('#validation-summary');
 target.innerHTML=issues.length?`<details><summary>${issues.length} item${issues.length===1?'':'s'} to review</summary><ul>${issues.map(x=>`<li>${clean(x.message)}</li>`).join('')}</ul></details>`:'<p class="validation-ok">Character choices are valid for the checks currently supported.</p>';
}
function currentFinances(){
 if([c.disadvantage1,c.disadvantage2].includes('Ruined'))return 'Poor';
 const levels=['Destitute','Poor','Moderate','Comfortable','Well-off','Millionaire'];
 let base=c.finances.trim()||profile().finance;
 if(c.ways.some(w=>w.name==='Way of silver'&&w.capacities?.[0])){const rank=levels.findIndex(x=>x.toLowerCase()===base.toLowerCase());if(rank>=0&&rank<4)base='Well-off'}
 if(c.trait!=='Heir/Heiress')return base;
 const index=levels.findIndex(x=>x.toLowerCase()===base.toLowerCase());return index<0?base:levels[Math.min(index+2,levels.length-1)];
}
function update(){
 const p=profile(), lv=c.levels.length+1, dis=Number(!!c.disadvantage1.trim())+Number(!!c.disadvantage2.trim()), spent=attributes.reduce((sum,a)=>sum+(costs[c.scores[a]]??0),0), budget=number(c.budget)+2*dis;
 const range=c.mode==='streets'?[14,18]:[18,24];
 $('#profile-summary').innerHTML=`<div class="profile-stat"><strong>d${p.die}</strong> hit die <span>At level 1, use the die maximum plus Constitution modifier for HP. At even levels through 10, roll it to gain HP.</span></div><div class="profile-stat"><strong>${p.attack}</strong> attack points <span>Allocate these between permitted attack types; their modifiers are added when rolling to hit.</span></div><div class="profile-stat"><strong>${p.ep}</strong> base EP <span>Exploit Points are spent to accomplish exceptional feats. Add Willpower modifier to this starting amount. If the total is negative, this tool assumes zero.</span></div><div class="profile-stat"><strong>${p.cp+(c.trait==='Adventurer'?2:0)}</strong> initial CP <span>Capacity Points buy abilities in your chosen Ways${c.trait==='Adventurer'?'; includes +2 from Adventurer':''}.</span></div><div class="profile-stat"><strong>${clean(currentFinances())}</strong> finances <span>Your starting lifestyle and available funds.</span></div>`;
 $('#profile-instructions').textContent=p.ways;
 for(const a of attributes){const target=document.querySelector(`[data-final-score="${a}"]`);if(target)target.textContent=`Final: ${score(a)} (${signed(mod(score(a)))})`;}
 $('#budget-status').textContent=`Characteristic points: ${spent} / ${budget}. ${number(c.budget)<range[0]||number(c.budget)>range[1]?`Base budget must be ${range.join('–')} for this mode.`:spent>budget?'Over budget.':`${budget-spent} remaining.`}`;
 const attacks=number(c.maBase)+number(c.raBase)+number(c.saBase);
 $('#attack-status').textContent=`Profile attack allocation: ${attacks} / ${p.attack}. ${c.mode!=='wonders'&&number(c.saBase)!==0?'Special attack allocation is only available to Wonders profiles.':''}`;
 const ethics=Object.values(c.ethics).reduce((a,v)=>a+number(v),0); $('#ethics-status').textContent=`Ethics: ${ethics} / 2 starting points. Later changes are determined with the GM.`;
 const spentCP=window.BATMAN_CREATOR_RULES.spent(c), availableCP=p.cp+2*c.levels.length+(c.trait==='Adventurer'?2:0); $('#cp-status').textContent=`Capacity points: ${spentCP} / ${availableCP} spent · ${availableCP-spentCP} remaining.`;
 $('#level-status').textContent=`Level ${lv} · ${lv<20?'Ready to advance.':'Maximum level reached.'}`;
 renderValidation();
 $('#level-history').innerHTML=c.levels.map((x,i)=>`<li>Level ${i+2}: +${number(x.hp)} HP${x.attack?`, +1 ${clean(x.attack.toUpperCase())}`:''}; +2 CP</li>`).join(''); save();
}
function resetProfile(){const p=profile();c.maBase=p.attack;c.raBase=0;c.saBase=0;c.edge=attributes[p.edges[0]];c.budget=c.mode==='streets'?16:20;initialize()}
document.addEventListener('input',e=>{
 const el=e.target;
 if(el.dataset.field){c[el.dataset.field]=el.type==='number'?number(el.value):el.value;if(el.dataset.field==='mode'||el.dataset.field==='profile'){resetProfile();return}if(['trait','disadvantage1','disadvantage2'].includes(el.dataset.field))renderTraits()}
 else if(el.dataset.score)c.scores[el.dataset.score]=number(el.value);
 else if(el.dataset.adjustment)c.adjustments[el.dataset.adjustment]=number(el.value);
 else if(el.dataset.ethics)c.ethics[el.dataset.ethics]=number(el.value);
 else if(el.dataset.way!==undefined){const i=+el.dataset.way,w=c.ways[i];
  if(el.dataset.ability!==undefined){const j=+el.dataset.ability,entry=window.BATMAN_CREATOR_RULES.lookup(w.name);w.capacities[j]=el.checked?entry.abilities[j].name:''}
  else if(el.dataset.augment!==undefined){w.augmented ||= Array(5).fill(false);w.augmented[+el.dataset.augment]=el.checked}
  else if(el.dataset.statAbility!==undefined){w.statChoices ||= {};w.statChoices[el.dataset.statAbility] ||= [];w.statChoices[el.dataset.statAbility][+el.dataset.statIndex]=el.value}
  else if(el.dataset.noteAbility!==undefined){w.abilityNotes ||= {};w.abilityNotes[el.dataset.noteAbility]=el.value}
  else if(el.dataset.part==='name'){
   if(w.name&&w.name!==el.value&&w.capacities.some(Boolean)&&!confirm('Changing this Way will remove its chosen capacities. Continue?')){el.value=w.name;return}
   if(w.name!==el.value){w.name=el.value;w.capacities=['','','','',''];w.augmented=[];w.statChoices={};w.abilityNotes={};w.extraLevels=0;w.prerequisiteConfirmed=false;w.specialty='';w.sportStat='';w.jackWay='';w.jackSpecialty=''}
   renderWays();
  }else if(el.dataset.part==='prerequisiteConfirmed')w.prerequisiteConfirmed=el.checked;
  else if(el.dataset.part==='extraLevels')w.extraLevels=number(el.value);
  else if(el.dataset.part==='specialty')w.specialty=el.value;
  else if(el.dataset.part==='sportStat')w.sportStat=el.value;
  else if(el.dataset.part==='jackWay'){w.jackWay=el.value;const borrowed=window.BATMAN_CREATOR_RULES.lookup(w.jackWay);w.abilityNotes ||= {};w.abilityNotes[0]=borrowed?`${borrowed.name}: ${borrowed.abilities[0].name}`:'';renderWays()}
  else if(el.dataset.part==='jackSpecialty'){w.jackSpecialty=el.value;const borrowed=window.BATMAN_CREATOR_RULES.lookup(w.jackWay);w.abilityNotes ||= {};w.abilityNotes[0]=borrowed?`${borrowed.name}: ${borrowed.abilities[0].name}${el.value?' — '+el.value:''}`:'';}
 }else return;
 update();
});

$('#level-up').onclick=()=>{const level=c.levels.length+2;if(level>20)return;const die=profile().die;let hp=level>10?(die>=10?2:1):level%2===0?Number($('#hp-roll').value):Math.max(0,mod(score('Constitution')));if(!Number.isInteger(hp)||(level<=10&&level%2===0&&(hp<1||hp>die))){$('#level-status').textContent=`Enter a hit die roll from 1 to ${die} before advancing.`;return}const attack=level%2===1?$('#attack-choice').value:'';c.levels.push({hp,attack});$('#hp-roll').value='';update()};
$('#new').onclick=()=>{if(confirm('Replace the character saved in this browser?')){c=initial();initialize();wizardStep=0;showWizard()}};
$('#download').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(c,null,2)],{type:'application/json'}));a.download='batman-character.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('#import').onchange=async e=>{try{const x=JSON.parse(await e.target.files[0].text());if(x.version!==1||!profiles[x.mode]?.[x.profile]||!Array.isArray(x.ways)||x.ways.length!==7||!Array.isArray(x.levels)||!x.scores||!x.ethics||!x.ways.every(w=>typeof w.name==='string'&&Array.isArray(w.capacities)&&w.capacities.length===5))throw Error();c=x;initialize()}catch{alert('This is not a valid Batman character file.')}e.target.value=''};
function sheet(){const p=profile(),level=c.levels.length+1,bonus=a=>c.levels.filter(l=>l.attack===a).length, hp=p.die+mod(score('Constitution'))+c.levels.reduce((n,l)=>n+number(l.hp),0)+(c.trait.toLowerCase()==='robust'?2*Math.min(level,10):0)+(window.BATMAN_CREATOR_RULES.sportEffect(c,'Constitution')?3:0), trait=c.trait.toLowerCase(), ma=number(c.maBase)+mod(score('Strength'))+bonus('ma')+(trait==='wrestler'?1:0)+(window.BATMAN_CREATOR_RULES.sportEffect(c,'Melee attack')?1:0),ra=number(c.raBase)+mod(score('Dexterity'))+bonus('ra')+(trait==='shooter'?1:0)+(window.BATMAN_CREATOR_RULES.sportEffect(c,'Ranged attack')?1:0), sa=number(c.saBase)+mod(score(c.saAttribute));
 const rows=o=>Object.entries(o).map(([a,b])=>`<tr><th>${clean(a)}</th><td>${clean(b)}</td></tr>`).join('');
 const way=w=>`<div class="sheet-way"><h3>${clean(w.name||'Way')}${w.specialty?' — '+clean(w.specialty):''}</h3><ol>${w.capacities.map((x,j)=>`<li>${clean(x)||'&nbsp;'}${x&&w.abilityNotes?.[j]?' — '+clean(w.abilityNotes[j]):''}</li>`).join('')}</ol></div>`;
 $('#sheet').innerHTML=`<article class="sheet-page"><h2>Information sheet</h2><div class="sheet-grid"><div><table>${rows({'Name':c.name,'Secret identity':c.identity,'Mode':c.mode,'Profile':c.profile,'Experience level':level,'Finances':currentFinances(),'Trait':`${c.trait}: ${window.BATMAN_TRAITS[c.trait]||c.traitEffect}`,'Disadvantages':[c.disadvantage1,c.disadvantage2].filter(Boolean).map(d=>`${d}: ${window.BATMAN_DISADVANTAGES[d]||''}`).join('\n')})}</table></div><div><h3>Characteristics</h3><table><tr><th>Characteristic</th><th>Value</th><th>MOD</th></tr>${attributes.map(a=>`<tr><td>${a}${window.BATMAN_CREATOR_RULES.characteristicEdges(c).includes(a)?' ★':''}</td><td>${score(a)}</td><td>${signed(mod(score(a)))}</td></tr>`).join('')}</table></div></div><div class="sheet-grid"><div><h3>Attacks & weapons</h3><table>${rows({'Melee attack':signed(ma),'Ranged attack':signed(ra),'Special attack':signed(sa),'Melee weapons':c.meleeWeapons,'Ranged weapons':c.rangedWeapons})}</table></div><div><h3>Secondary characteristics</h3><table>${rows({'Hit points':hp,'Hit die':`d${p.die}`,'Exploit points':Math.max(0,p.ep+mod(score('Willpower'))),'Initiative':score('Dexterity')-number(c.initPenalty)+(trait==='quick'?3:0),'Defense':10+mod(score('Dexterity'))+number(c.defBonus)+(window.BATMAN_CREATOR_RULES.sportEffect(c,'Dexterity')?1:0),'Damage reduction':c.damageReduction,'Temporary DD':c.temporaryDD,'Sport melee damage bonus':window.BATMAN_CREATOR_RULES.sportEffect(c,'Strength')?'+1':''})}</table></div></div><h3>Initial Ways</h3><div class="sheet-ways">${c.ways.slice(0,3).map(way).join('')}</div><div class="sheet-section"><h3>Ethics</h3><table><tr>${Object.entries(c.ethics).map(([k,v])=>`<th>${clean(k)}: ${number(v)}</th>`).join('')}</tr></table></div></article><article class="sheet-page"><h2>Ways, background & equipment</h2><div class="sheet-ways">${c.ways.slice(3).map(way).join('')}</div><div class="sheet-grid"><div><h3>Background & languages</h3><div class="sheet-text">${clean(c.background)}\n\nLanguages: ${clean(c.languages)}</div></div><div><h3>Equipment</h3><div class="sheet-text">${clean(c.equipment)}</div></div></div></article>`}
$('#sheet-button').onclick=()=>{const issues=window.BATMAN_CREATOR_RULES.validate(c,profiles);$('#sheet-validation').innerHTML=issues.length?`<details open><summary>${issues.length} item${issues.length===1?'':'s'} to resolve before PDF export</summary><ul>${issues.map(x=>`<li>${clean(x.message)}</li>`).join('')}</ul></details>`:'<p class="validation-ok">The implemented character checks pass.</p>';$('#print').disabled=issues.length>0;sheet();$('#editor').hidden=true;$('#sheet-view').hidden=false;window.scrollTo(0,0)};$('#back').onclick=()=>{$('#editor').hidden=false;$('#sheet-view').hidden=true};$('#print').onclick=()=>window.print();initialize();

const wizardSections=[...document.querySelectorAll('#editor > section.panel')];let wizardStep=0;
function showWizard(){wizardSections.forEach((section,i)=>section.hidden=i!==wizardStep);$('#wizard-prev').hidden=wizardStep===0;$('#wizard-next').hidden=wizardStep===wizardSections.length-1;$('#wizard-position').textContent=`Step ${wizardStep+1} of ${wizardSections.length}`;}
$('#wizard-prev').onclick=()=>{wizardStep=Math.max(0,wizardStep-1);showWizard();window.scrollTo(0,0)};
$('#wizard-next').onclick=()=>{wizardStep=Math.min(wizardSections.length-1,wizardStep+1);showWizard();window.scrollTo(0,0)};
showWizard();
const creatorHints={
 profile:'A profile provides starting hit die, attack allocation, Exploit Points, Capacity Points and initial Way choices.',
 trait:'A Trait is a distinctive aptitude. Choose one and expand it below to see its complete effect.',
 budget:'The GM chooses the base characteristic point budget for the campaign. Each disadvantage adds two points.',
 edge:'For a primary characteristic test with an Edge, roll two d20 and choose one result. An Edge in Strength or Dexterity does not automatically apply to attacks.',
 maBase:'Melee Attack: the profile contribution to close-combat attack tests. Add the Strength modifier.',
 raBase:'Ranged Attack: the profile contribution to ranged attack tests. Add the Dexterity modifier.',
 saBase:'Special Attack: used for special attacks such as powers, using the associated characteristic modifier.',
 defBonus:'Defense is the target number to hit you: 10 plus Dexterity modifier and applicable bonuses.',
 damageReduction:'Damage Reduction (DR) reduces applicable damage according to the type of protection.',
 temporaryDD:'Damage Dice (DD) determine damage; temporary damage represents non-permanent harm.'
};
for(const [field,description] of Object.entries(creatorHints)){
 const control=document.querySelector(`[data-field="${field}"]`),label=control?.closest('label');if(!label)continue;
 const labelName=[...label.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim();if(labelName)control.setAttribute('aria-label',labelName);
 const heading=document.createElement('span');heading.className='label-heading';
 while(label.firstChild&&label.firstChild!==control)heading.append(label.firstChild);
 const help=document.createElement('span');help.className='help-wrap';
 const toggle=document.createElement('button');toggle.type='button';toggle.className='term-help';toggle.textContent='?';toggle.setAttribute('aria-label',`Help: ${field}`);toggle.setAttribute('aria-expanded','false');
 const tip=document.createElement('span');tip.className='help-popup';tip.textContent=description;tip.hidden=true;
 toggle.onclick=()=>{tip.hidden=!tip.hidden;toggle.setAttribute('aria-expanded',String(!tip.hidden))};
 help.append(toggle,tip);heading.append(help);label.insertBefore(heading,control);
}
