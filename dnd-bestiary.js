if (/(?:^|[?&])embed=1(?:&|$)/.test(location.search || '')) document.body.classList.add('embedded-bestiary');
const getSourceLabel = window.dndBestiarySourceLabel;

const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sizes = {T:'Tiny',S:'Small',M:'Medium',L:'Large',H:'Huge',G:'Gargantuan',V:'Varies'};
const alignment = {L:'lawful',N:'neutral',C:'chaotic',G:'good',E:'evil',U:'unaligned',A:'any alignment',NX:'any non-lawful alignment',NY:'any non-chaotic alignment',NG:'any non-good alignment'};
const sizeOf = m => Array.isArray(m.size) ? m.size : m.size ? [m.size] : [];
const typeOf = m => typeof m.type === 'string' ? m.type : typeof m.type?.type === 'string' ? m.type.type : m.type?.type?.choose?.join(' or ') || 'Unknown';
const crOf = m => String(typeof m.cr === 'object' ? m.cr.cr ?? 'Unknown' : m.cr ?? 'Unknown');
const crNumber = m => { const s = crOf(m); if (s.includes('/')) { const [a,b] = s.split('/').map(Number); return a / b; } return s === 'Unknown' ? NaN : Number(s); };
const urlFor = m => `#${encodeURIComponent(m.name.toLowerCase())}_${encodeURIComponent(m.source.toLowerCase())}`;
const sourceDates = window.dndBestiarySourceDates || {};
const editionFor = source => source === 'BotG' ? '2014' : sourceDates[source] ? (sourceDates[source] >= '2024-09-17' ? '2024' : '2014') : null;
let monsters = [], legendaryGroups = new Map(), sort = 'name', direction = 1, limit = 200, edition = 'mix';

// 5etools uses inline tags for references, dice, and emphasis. Render their readable labels.
function plainMarkup(value) {
  let s = String(value ?? '');
  for (let i=0; i<5 && /\{@/.test(s); i++) s = s.replace(/\{@(\w+) ([^{}]*)\}/g, (_, tag, body) => {
    const parts = body.split('|');
    if (tag === 'atk') return ({mw:'Melee Weapon Attack:',rw:'Ranged Weapon Attack:',ms:'Melee Spell Attack:',rs:'Ranged Spell Attack:', 'mw,rw':'Melee or Ranged Weapon Attack:'}[parts[0]] || parts[0]);
    if (tag === 'h') return 'Hit: ';
    if (tag === 'hit') return `${Number(parts[0]) >= 0 ? '+' : ''}${parts[0]}`;
    if (tag === 'dc') return `DC ${parts[0]}`;
    if (tag === 'recharge') return `(Recharge ${parts[0] || '6'}–6)`;
    return parts[2] || parts[0];
  });
  return s.replace(/\{@h\}/g,'Hit: ');
}
const text = v => esc(plainMarkup(v));
function entryText(value) {
  return String(value).split(/(\{@creature [^{}]+\})/g).map(part => {
    const match = /^\{@creature ([^|{}]+)\|([^|{}]+)\|([^{}]+)\}$/.exec(part);
    return match ? `<a href="${esc(urlFor({name:match[1], source:match[2]}))}">${text(match[3])}</a>` : text(part);
  }).join('');
}
function list(v) { return (Array.isArray(v) ? v : [v]).filter(x => x != null).map(x => typeof x === 'object' ? (x.special || x.note || Object.values(x).map(list).join(' ')) : plainMarkup(x)).join(', '); }
function entries(value) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return `<p>${entryText(value)}</p>`;
  if (Array.isArray(value)) return value.map(entries).join('');
  if (value.type === 'list') return `<ul>${(value.items || []).map(x => `<li>${typeof x === 'string' ? text(x) : entries(x)}</li>`).join('')}</ul>`;
  if (value.type === 'table') return `<table>${value.caption ? `<caption>${text(value.caption)}</caption>` : ''}<thead><tr>${(value.colLabels || []).map(c=>`<th>${text(c)}</th>`).join('')}</tr></thead><tbody>${(value.rows || []).map(row=>`<tr>${row.map(c=>`<td>${text(typeof c === 'object' ? c.entry ?? c.roll?.exact ?? '' : c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const heading = value.name ? `<strong><em>${text(value.name)}.</em></strong> ` : '';
  const children = value.entries ?? value.entry ?? value.items;
  if (typeof children === 'string') return `<p>${heading}${entryText(children)}</p>`;
  if (Array.isArray(children) && typeof children[0] === 'string') return `<p>${heading}${entryText(children[0])}</p>${entries(children.slice(1))}`;
  return `${heading ? `<p>${heading}</p>` : ''}${entries(children)}`;
}
function speed(v) { if (!v) return '—'; return Object.entries(v).filter(([k])=>!['canHover','choose'].includes(k)).map(([k,x])=>`${k === 'walk' ? '' : `${k} `}${typeof x === 'object' ? `${x.number ?? ''} ${x.condition ?? ''}` : x} ft.`).join(', ') + (v.canHover ? ' (hover)' : ''); }
function ac(v) { return (v || []).map(x=>typeof x === 'object' ? `${x.ac ?? x.special ?? ''}${x.from ? ` (${list(x.from)})` : ''}${x.condition ? ` ${plainMarkup(x.condition)}` : ''}` : x).join(', ') || '—'; }
function statblock(m) {
  const type = `${typeOf(m)}${m.type?.tags ? ` (${list(m.type.tags)})` : ''}`;
  const align = (m.alignment || []).map(x=>typeof x === 'string' ? alignment[x] || x : x.special || list(x.alignment?.map(a=>alignment[a] || a))).join(' ');
  const line = (label, value) => value ? `<p><strong>${label}</strong> ${text(value)}</p>` : '';
  const scores = ['str','dex','con','int','wis','cha'].map(k=>{const n=m[k]; return `<div><strong>${k.toUpperCase()}</strong>${n == null ? '—' : `${n} (${Math.floor((n-10)/2)>=0?'+':''}${Math.floor((n-10)/2)})`}</div>`}).join('');
  const section = (label, v, header) => v?.length ? `<h2>${label}</h2>${entries(header)}${entries(v)}` : '';
  const spells = (m.spellcasting || []).map(s => `<p><strong><em>${text(s.name)}.</em></strong> ${text((s.headerEntries || []).join(' '))}</p>${Object.entries(s.will ? {atWill:s.will,...s} : s).filter(([k])=>['atWill','daily','rest','weekly','spells'].includes(k)).map(([k,v])=>`<p><strong>${text(k)}:</strong> ${text(typeof v === 'object' && !Array.isArray(v) ? Object.entries(v).map(([level,sp])=>`${level}: ${list(sp.spells || sp)}`).join('; ') : list(v))}</p>`).join('')}${entries(s.footerEntries)}`).join('');
  const special = [['Saving Throws',m.save],['Skills',m.skill]].map(([label,v])=>v ? line(label,Object.entries(v).map(([k,x])=>`${k} ${x}`).join(', ')) : '').join('');
  const group = m.legendaryGroup && legendaryGroups.get(`${m.legendaryGroup.name.toLowerCase()}|${m.legendaryGroup.source.toLowerCase()}`);
  const traits = [['Damage Vulnerabilities',m.vulnerable],['Damage Resistances',m.resist],['Damage Immunities',m.immune],['Condition Immunities',m.conditionImmune],['Senses',[...(m.senses || []), ...(m.passive != null ? [`passive Perception ${m.passive}`] : [])]],['Languages',m.languages]].map(([k,v])=>line(k,list(v))).join('');
  return `<div class="dnd-stat"><span class="creature-edition">${text(editionFor(m.source) || "Unknown")} creature</span><h1>${text(m.name)}</h1><p><em>${text(sizeOf(m).map(x=>sizes[x] || x).join(' or '))} ${text(type || 'creature')}${align ? `, ${text(m.alignmentPrefix || '')}${text(align)}` : ''}</em></p><hr>${line('Armor Class',ac(m.ac))}${line('Hit Points',m.hp ? `${m.hp.average ?? m.hp.special ?? ''}${m.hp.formula ? ` (${m.hp.formula})` : ''}` : '')}${line('Speed',speed(m.speed))}<hr><div class="ability-scores">${scores}</div><hr>${special}${traits}${line('Challenge',crOf(m))}${line('Proficiency Bonus',m.pbNote || (Number.isFinite(crNumber(m)) ? `+${Math.max(2,Math.ceil(crNumber(m)/4)+1)}` : ''))}<hr>${entries(m.trait)}${spells}${section('Actions',m.action,m.actionHeader)}${section('Bonus Actions',m.bonus,m.bonusHeader)}${section('Reactions',m.reaction,m.reactionHeader)}${section('Legendary Actions',m.legendary,m.legendaryHeader)}${section('Mythic Actions',m.mythic,m.mythicHeader)}${section('Variants',m.variant)}${section('Lair Actions',group?.lairActions || m.lairActions)}${section('Regional Effects',group?.regionalEffects || m.regionalEffects)}${section('Mythic Encounter',group?.mythicEncounter)}${m.detailNotes?.length ? `<aside class="creature-detail-notes">${entries(m.detailNotes)}</aside>` : ''}<p class="source-line">Source: ${text(getSourceLabel(m.source))}${m.page ? `, p. ${text(m.page)}` : ''}${m.source === 'BotG' ? '' : ` · <a href="https://5e.tools/bestiary.html${urlFor(m)}" target="_blank" rel="noopener">View on 5e.tools</a>`}</p></div>`;
}
function creatureDetail(m) {
  if (!m.lore?.length) return statblock(m);
  return `<div class="creature-tabs" role="tablist" aria-label="Creature information"><button type="button" role="tab" id="stat-tab" aria-controls="stat-panel" aria-selected="true" tabindex="0" data-creature-tab="stat">Stat block</button><button type="button" role="tab" id="lore-tab" aria-controls="lore-panel" aria-selected="false" tabindex="-1" data-creature-tab="lore">Lore</button></div><div id="stat-panel" role="tabpanel" aria-labelledby="stat-tab">${statblock(m)}</div><div id="lore-panel" role="tabpanel" aria-labelledby="lore-tab" hidden><div class="dnd-stat creature-lore"><h1>${text(m.name)}</h1><h2>Lore</h2>${entries(m.lore)}<p class="source-line">Source: ${text(getSourceLabel(m.source))}${m.lorePage ? `, p. ${text(m.lorePage)}` : ''}</p></div></div>`;
}
function selectCreatureTab(tab) {
  const container = $('#statblock');
  for (const button of container.querySelectorAll('[data-creature-tab]')) {
    const selected = button === tab;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    container.querySelector(`#${button.getAttribute('aria-controls')}`).hidden = !selected;
  }
}
function render() {
 const hash = location.hash.slice(1); const found = monsters.find(m=>urlFor(m).slice(1).toLowerCase() === hash.toLowerCase());
 $('#bestiary-main').hidden = !!hash; $('#detail').hidden = !hash;
 if (hash) { $('#statblock').innerHTML = found ? creatureDetail(found) : `<p>${monsters.length ? 'Creature not found.' : 'Loading creature sources…'}</p>`; return; }
 const query = $('#search').value.trim().toLowerCase(), min = $('#min').value, max = $('#max').value;
 const filtered = monsters.filter(m => (edition === 'mix' || editionFor(m.source) === edition) && [m.name, ...(m.aliases || [])].some(name => name.toLowerCase().includes(query)) && (!$('#type').value || typeOf(m) === $('#type').value) && (!$('#size').value || sizeOf(m).includes($('#size').value)) && (!$('#source').value || m.source === $('#source').value) && (!min || crNumber(m) >= Number(min)) && (!max || crNumber(m) <= Number(max)));
 filtered.sort((a,b)=>direction*(sort === 'cr' ? ((crNumber(a)||0)-(crNumber(b)||0)) : String(sort === 'type' ? typeOf(a) : a[sort] || '').localeCompare(String(sort === 'type' ? typeOf(b) : b[sort] || ''))) || a.name.localeCompare(b.name));
 $('#count').textContent = filtered.length.toLocaleString(); $('#empty').hidden = !!filtered.length || !monsters.length;
 $('#rows').innerHTML = filtered.slice(0,limit).map(m=>`<tr><td><a class="creature-name" href="${urlFor(m)}">${text(m.name)}</a></td><td>${text(crOf(m))}</td><td>${text(typeOf(m))}</td><td>${text(m.source)}</td></tr>`).join('');
 $('#more')?.remove(); if (filtered.length > limit) { const b=document.createElement('button'); b.id='more'; b.textContent=`Show more (${(filtered.length-limit).toLocaleString()} remaining)`; b.onclick=()=>{limit+=200;render()}; $('.table-scroll').after(b); }
}
$('#statblock').addEventListener('click', event => {
  const tab = event.target.closest('[data-creature-tab]');
  if (tab) selectCreatureTab(tab);
});
$('#statblock').addEventListener('keydown', event => {
  const current = event.target.closest('[data-creature-tab]');
  if (!current || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const tabs = [...$('#statblock').querySelectorAll('[data-creature-tab]')];
  const index = tabs.indexOf(current);
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  event.preventDefault();
  selectCreatureTab(tabs[next]);
  tabs[next].focus();
});
function options(id, values, label = x=>x) { const select = $(id); for (const v of [...values].sort((a,b)=>label(a).localeCompare(label(b)))) { const o=document.createElement('option'); o.value=v; o.textContent=label(v); select.append(o); } }
function updateSources() {
 const select = $('#source'), selected = select.value;
 select.innerHTML = '<option value="">All sources</option>';
 const available = new Set(monsters.filter(m => edition === 'mix' || editionFor(m.source) === edition).map(m => m.source));
 options('#source',available,x=>getSourceLabel(x));
 select.value = available.has(selected) ? selected : '';
}
async function load() {
 try {
  if (window.dndBestiaryReady) await window.dndBestiaryReady;
  const data = window.dndBestiaryData;
  if (!data || !Array.isArray(data.monster)) throw Error('Local creature data is missing');
  monsters = [...data.monster, ...(window.dndGreenwoldCreatures || [])];
  legendaryGroups = new Map((data.legendaryGroup || []).map(group => [`${group.name.toLowerCase()}|${group.source.toLowerCase()}`, group]));
  options('#type',new Set(monsters.map(typeOf))); options('#size',new Set(monsters.flatMap(sizeOf)),x=>sizes[x] || x); updateSources();
  $('#status').textContent='';
  render();
 } catch(e) { $('#status').textContent=`Could not load the local bestiary. Make sure the data files are present and reload. (${e.message})`; if(location.hash) $('#statblock').textContent=$('#status').textContent; }
}
$('#rows').addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.target.closest('a')) return;
  const row = event.target.closest('tr');
  const link = row?.querySelector('a.creature-name');
  if (link && !window.getSelection()?.toString()) location.hash = link.getAttribute('href');
});
for(const id of ['search','type','size','source','min','max']) $('#'+id).addEventListener('input',()=>{limit=200;render()});
$('#clear').onclick=()=>{for(const id of ['search','type','size','source','min','max']) $('#'+id).value='';limit=200;render()};
document.querySelectorAll('[data-edition]').forEach(button => button.addEventListener('click', () => {
 edition = button.dataset.edition;
 document.querySelectorAll('[data-edition]').forEach(option => option.setAttribute('aria-pressed', String(option === button)));
 limit = 200; updateSources(); render();
}));
document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{direction=sort===b.dataset.sort?-direction:1;sort=b.dataset.sort;render()});
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0)});
load();

