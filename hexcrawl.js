const STORAGE = 'relic-hexcrawl-v1';
const terrains = { Plains: '#728d58', Forest: '#41684d', Hills: '#987f56', Mountains: '#777d78', Swamp: '#5b7462', Desert: '#bd9e61', Water: '#527f91', Tundra: '#92a7a4' };
const $ = id => document.getElementById(id);
const fresh = () => ({ version: 1, name: 'Untitled wilderness', columns: 8, rows: 6, scale: 6, hexes: {} });
let crawl = fresh(), selected = '0101';
function validate(data) {
  if (!data || data.version !== 1 || typeof data.name !== 'string' || data.name.length > 100 || !Number.isInteger(data.columns) || data.columns < 1 || data.columns > 20 || !Number.isInteger(data.rows) || data.rows < 1 || data.rows > 20 || typeof data.scale !== 'number' || !Number.isFinite(data.scale) || data.scale < 0.1 || data.scale > 1000 || !data.hexes || typeof data.hexes !== 'object' || Array.isArray(data.hexes)) throw new Error('Invalid hexcrawl file.');
  const hexes = {};
  for (const [id, hex] of Object.entries(data.hexes)) {
    if (!/^\d{4}$/.test(id) || +id.slice(0, 2) < 1 || +id.slice(0, 2) > data.columns || +id.slice(2) < 1 || +id.slice(2) > data.rows || !hex || typeof hex !== 'object' || !Object.hasOwn(terrains, hex.terrain) || ['location', 'notes', 'travel'].some(k => typeof hex[k] !== 'string')) throw new Error('Invalid hex data.');
    hexes[id] = { terrain: hex.terrain, location: hex.location, notes: hex.notes, travel: hex.travel };
  }
  return { version: 1, name: data.name, columns: data.columns, rows: data.rows, scale: data.scale, hexes };
}
try { const stored = localStorage.getItem(STORAGE); if (stored) crawl = validate(JSON.parse(stored)); } catch { $('status').textContent = 'Could not load the saved crawl.'; }
const hexId = (col, row) => String(col).padStart(2, '0') + String(row).padStart(2, '0');
const getHex = id => crawl.hexes[id] || { terrain: 'Plains', location: '', notes: '', travel: '' };
function save() { try { localStorage.setItem(STORAGE, JSON.stringify(crawl)); $('status').textContent = 'Saved in this browser'; } catch { $('status').textContent = 'Could not save in this browser; download your crawl.'; } }
function draw() {
  const svg = $('map'); svg.replaceChildren();
  const width = 90 + (crawl.columns - 1) * 67.5, height = 80 + (crawl.rows - 1) * 78 + (crawl.columns > 1 ? 39 : 0);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`); svg.setAttribute('width', width); svg.setAttribute('height', height);
  const ns = 'http://www.w3.org/2000/svg';
  for (let c = 1; c <= crawl.columns; c++) for (let r = 1; r <= crawl.rows; r++) {
    const id = hexId(c, r), hex = getHex(id), x = 45 + (c - 1) * 67.5, y = 40 + (r - 1) * 78 + (c % 2 === 0 ? 39 : 0);
    const group = document.createElementNS(ns, 'g'); group.setAttribute('class', `hex${id === selected ? ' selected' : ''}`); group.setAttribute('tabindex', '0'); group.setAttribute('role', 'button'); group.setAttribute('aria-label', `Hex ${id}, ${hex.terrain}${hex.location ? ', ' + hex.location : ''}`);
    const polygon = document.createElementNS(ns, 'polygon'); polygon.setAttribute('points', `${x-45},${y} ${x-22.5},${y-39} ${x+22.5},${y-39} ${x+45},${y} ${x+22.5},${y+39} ${x-22.5},${y+39}`); polygon.setAttribute('fill', terrains[hex.terrain]); group.append(polygon);
    const label = document.createElementNS(ns, 'text'); label.setAttribute('x', x); label.setAttribute('y', y + (hex.location ? 0 : 4)); label.textContent = id; group.append(label);
    if (hex.location) { const marker = document.createElementNS(ns, 'text'); marker.setAttribute('x', x); marker.setAttribute('y', y + 19); marker.setAttribute('class', 'marker'); marker.textContent = '✦'; group.append(marker); }
    const select = () => { selected = id; render(); }; group.addEventListener('click', select); group.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(); $('terrain').focus(); } }); svg.append(group);
  }
}
function renderKey() {
  const list = $('key-list'); list.replaceChildren(); const entries = Object.entries(crawl.hexes).filter(([, h]) => h.location || h.notes || h.travel).sort(([a], [b]) => a.localeCompare(b));
  $('progress').textContent = `${entries.length} keyed of ${crawl.columns * crawl.rows} hexes`;
  if (!entries.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = 'No keyed hexes yet. Select a hex to start.'; list.append(p); return; }
  for (const [id, hex] of entries) { const article = document.createElement('article'); article.className = 'key-entry'; const title = document.createElement('h3'); title.textContent = `${id} · ${hex.location || 'Unnamed location'}`; article.append(title); const terrain = document.createElement('p'); terrain.className = 'terrain-name'; terrain.textContent = hex.terrain; article.append(terrain); for (const [prefix, value] of [['', hex.notes], ['Travel & encounters: ', hex.travel]]) if (value) { const p = document.createElement('p'); p.textContent = prefix + value; article.append(p); } list.append(article); }
}
function render() { $('name').value = crawl.name; $('columns').value = crawl.columns; $('rows').value = crawl.rows; $('scale').value = crawl.scale; $('hex-title').textContent = `Hex ${selected}`; $('empty').hidden = true; $('editor').hidden = false; const hex = getHex(selected); for (const field of ['terrain','location','notes','travel']) $(field).value = hex[field]; draw(); renderKey(); }
for (const field of ['terrain','location','notes','travel']) $(field).addEventListener('input', () => { crawl.hexes[selected] = { ...getHex(selected), [field]: $(field).value }; save(); draw(); renderKey(); });
$('name').addEventListener('input', e => { crawl.name = e.target.value; save(); });
$('scale').addEventListener('change', e => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= 0.1 && n <= 1000) { crawl.scale = n; save(); } else { e.target.value = crawl.scale; $('status').textContent = 'Hex size must be between 0.1 and 1000 miles.'; } });
$('resize').addEventListener('click', () => { const columns = Number($('columns').value), rows = Number($('rows').value); if (!Number.isInteger(columns) || columns < 1 || columns > 20 || !Number.isInteger(rows) || rows < 1 || rows > 20) { $('status').textContent = 'Choose 1–20 rows and columns.'; return; } const removed = Object.keys(crawl.hexes).filter(id => +id.slice(0,2) > columns || +id.slice(2) > rows); if (removed.length && !confirm(`Resizing will remove ${removed.length} edited hex(es). Continue?`)) return; for (const id of removed) delete crawl.hexes[id]; crawl.columns = columns; crawl.rows = rows; if (+selected.slice(0,2) > columns || +selected.slice(2) > rows) selected = '0101'; save(); render(); });
$('new').addEventListener('click', () => { if (!confirm('Start a new crawl? Download your current crawl first if you want to keep it.')) return; crawl = fresh(); selected = '0101'; save(); render(); });
$('download').addEventListener('click', () => { const blob = new Blob([JSON.stringify(crawl, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = (crawl.name.trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'hexcrawl') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); });
$('open').addEventListener('change', async e => { const file = e.target.files[0]; if (!file) return; try { const imported = validate(JSON.parse(await file.text())); if (confirm('Open this crawl? Download your current crawl first if you want to keep it.')) { crawl = imported; selected = '0101'; save(); render(); } } catch { $('status').textContent = 'Could not open this file: invalid hexcrawl JSON.'; } e.target.value = ''; });
$('print').addEventListener('click', () => window.print());
render();
