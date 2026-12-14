const fileInput = document.querySelector('#pdf-file');
const workspace = document.querySelector('#workspace');
const status = document.querySelector('#status');
const start = document.querySelector('#range-start');
const end = document.querySelector('#range-end');
const preview = document.querySelector('#pdf-preview');
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const parity = document.querySelector('#left-parity');
let file, pdf, total = 0, page = 1, requestId = 0, renderTask, spreadLayout = [];
const surface = document.querySelector('#preview-surface');
const selectionOverlay = document.querySelector('#selection-overlay');
pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';

function spreadStart(pageNumber) {
  const leftIsOdd = parity.value === 'odd';
  return (pageNumber % 2 === (leftIsOdd ? 1 : 0)) ? pageNumber : pageNumber - 1;
}

async function showPage() {
  const id = ++requestId;
  if (renderTask) renderTask.cancel();
  const first = Number(start.value), last = Number(end.value);
  const left = spreadStart(page);
  const pages = [left, left + 1].map(number => number >= first && number <= last && number >= 1 && number <= total ? number : null);
  previous.disabled = left <= spreadStart(first);
  next.disabled = left >= spreadStart(last);
  const visible = pages.filter(Boolean);
  document.querySelector('#page-label').textContent = `${visible.length === 2 ? `Pages ${visible[0]}–${visible[1]}` : `Page ${visible[0]}`} of ${total}`;
  status.textContent = 'Loading pages…';
  preview.width = 0; preview.height = 0;
  spreadLayout = []; selectionOverlay.width = 0; selectionOverlay.height = 0;
  try {
    const rendered = [];
    const pageData = [];
    for (const number of pages) {
      if (!number) { rendered.push(null); pageData.push(null); continue; }
      const pdfPage = await pdf.getPage(number);
      if (id !== requestId) return;
      const viewport = pdfPage.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      const task = pdfPage.render({ canvasContext: canvas.getContext('2d'), viewport });
      renderTask = task;
      await task.promise;
      if (id !== requestId) return;
      rendered.push(canvas);
      pageData.push({ number, pdfPage, viewport });
    }
    const fallback = rendered.find(Boolean);
    const leftWidth = rendered[0]?.width || fallback.width;
    const rightWidth = rendered[1]?.width || fallback.width;
    preview.width = leftWidth + rightWidth;
    preview.height = Math.max(...rendered.filter(Boolean).map(canvas => canvas.height));
    surface.style.setProperty('--fit-width', `${69 * preview.width / preview.height}vh`);
    const ctx = preview.getContext('2d');
    if (rendered[0]) ctx.drawImage(rendered[0], 0, 0);
    if (rendered[1]) ctx.drawImage(rendered[1], leftWidth, 0);
    spreadLayout = pageData.map((item, index) => item && ({ ...item, x: index ? leftWidth : 0, width: rendered[index].width, height: rendered[index].height })).filter(Boolean);
    selectionOverlay.width = preview.width; selectionOverlay.height = preview.height;
    status.textContent = '';
  } catch (error) { if (id === requestId && error.name !== 'RenderingCancelledException') status.textContent = `Could not render these pages: ${error.message}`; }
}
function updateRange(changed) {
  if (Number(start.value) > Number(end.value)) {
    if (changed === start) start.value = end.value; else end.value = start.value;
  }
  const first = Number(start.value), last = Number(end.value);
  document.querySelector('#range-label').textContent = first === last ? `Page ${first}` : `Pages ${first}–${last}`;
  const fill = document.querySelector('.range-fill');
  fill.style.left = `${total > 1 ? (first - 1) / (total - 1) * 100 : 0}%`;
  fill.style.right = `${total > 1 ? 100 - (last - 1) / (total - 1) * 100 : 0}%`;
  start.setAttribute('aria-valuetext', `Page ${first}`); end.setAttribute('aria-valuetext', `Page ${last}`);
  const selectedPage = Math.max(first, Math.min(last, page));
  page = selectedPage;
  showPage();
}
fileInput.addEventListener('change', async () => {
  if (!fileInput.files[0]) return;
  if (!extracted.hidden && !window.confirm('Opening another PDF will clear the extracted dungeon. Download it first if you want to keep it. Continue?')) { fileInput.value = ''; return; }
  file = fileInput.files[0]; fileInput.value = ''; const id = ++requestId;
  workspace.hidden = true;
  resetExtraction();
  if (renderTask) renderTask.cancel();
  if (pdf) { pdf.destroy(); pdf = null; }
  preview.width = 0; preview.height = 0;
  status.textContent = 'Opening PDF…';
  if (file.size > 200 * 1024 * 1024) { status.textContent = 'PDF is too large (200 MB maximum).'; return; }
  try {
    const data = await file.arrayBuffer();
    const loaded = await pdfjsLib.getDocument({ data }).promise;
    if (id !== requestId) { loaded.destroy(); return; }
    pdf = loaded; total = pdf.numPages; page = 1;
    start.max = end.max = total; start.value = 1; end.value = total;
    start.disabled = end.disabled = total === 1;
    document.querySelector('#filename').textContent = file.name;
    document.querySelector('#last-page').textContent = `Page ${total}`;
    workspace.hidden = false; updateRange();
  } catch (error) { if (id === requestId) status.textContent = error.name === 'PasswordException' ? 'Password-protected PDFs are not supported.' : `Could not open this PDF: ${error.message}`; }
});
start.addEventListener('input', () => updateRange(start));
end.addEventListener('input', () => updateRange(end));
previous.addEventListener('click', () => { if (!previous.disabled) { page = Math.max(Number(start.value), spreadStart(page) - 2); showPage(); } });
next.addEventListener('click', () => { if (!next.disabled) { page = Math.min(Number(end.value), spreadStart(page) + 2); showPage(); } });
parity.addEventListener('change', () => { if (pdf) showPage(); });

const zoomOut = document.querySelector('#zoom-out');
const zoomIn = document.querySelector('#zoom-in');
const zoomLevel = document.querySelector('#zoom-level');
let zoom = 100;
function updateZoom() {
  surface.style.setProperty('--page-zoom', String(zoom / 100));
  zoomLevel.textContent = `${zoom}%`;
  zoomOut.disabled = zoom <= 50;
  zoomIn.disabled = zoom >= 200;
}
zoomOut.addEventListener('click', () => { zoom = Math.max(50, zoom - 25); updateZoom(); });
zoomIn.addEventListener('click', () => { zoom = Math.min(200, zoom + 25); updateZoom(); });
updateZoom();

// Extraction uses canvas coordinates, so selection remains accurate at any zoom.
const cropButton = document.querySelector('#crop-mode');
const textButton = document.querySelector('#text-mode');
const selectionHint = document.querySelector('#selection-hint');
const extracted = document.querySelector('#extracted');
const dungeonName = document.querySelector('#dungeon-name');
const dungeonSystem = document.querySelector('#dungeon-system');
let selectedSystem = '';
dungeonSystem.addEventListener('change', () => {
  if (regions.some(region => region.creatures?.length) && !window.confirm('Changing the game system removes the creatures from all areas. Continue?')) { dungeonSystem.value = selectedSystem; return; }
  selectedSystem = dungeonSystem.value; regions.forEach(region => { region.creatures = []; }); renderRegionList();
});
const mapCanvas = document.querySelector('#dungeon-image');
const mapOverlay = document.querySelector('#map-overlay');
const mapSurface = document.querySelector('.map-surface');
function fitDungeonImage() { mapSurface.style.setProperty('--fit-width', `${69 * mapCanvas.width / mapCanvas.height}vh`); }
const drawButton = document.querySelector('#draw-region');
const cancelButton = document.querySelector('#cancel-region');
const mapHint = document.querySelector('#map-hint');
const editor = document.querySelector('#link-editor');
const linkedImage = document.querySelector('#linked-image');
const markerColor = document.querySelector('#marker-color');
const markerWidth = document.querySelector('#marker-width');
const markerWidthValue = document.querySelector('#marker-width-value');
const textSource = document.querySelector('#text-source');
const saveLink = document.querySelector('#save-link');
const regionList = document.querySelector('#region-list');
let selectionMode = null, rectangleStart = null, drawing = false, drawingPoints = [], pendingPoints = null, regions = [], sourcePages = [], linkedImageData = null, targetRegion = null;

function setSelectionMode(mode) {
  selectionMode = mode; rectangleStart = null;
  selectionOverlay.hidden = !mode;
  cropButton.setAttribute('aria-pressed', String(mode === 'crop'));
  textButton.setAttribute('aria-pressed', String(mode === 'text'));
  const ctx = selectionOverlay.getContext('2d'); ctx.clearRect(0, 0, selectionOverlay.width, selectionOverlay.height);
  selectionHint.textContent = mode === 'crop' ? 'Drag a rectangle around the dungeon on the pages below.' : mode === 'text' ? 'Navigate to the description, then drag a rectangle around it.' : 'Choose “Select dungeon image”, then drag a rectangle over the map.';
}
function canvasPoint(event, canvas) {
  const rect = canvas.getBoundingClientRect();
  return { x: Math.max(0, Math.min(canvas.width, (event.clientX - rect.left) * canvas.width / rect.width)), y: Math.max(0, Math.min(canvas.height, (event.clientY - rect.top) * canvas.height / rect.height)) };
}
function resetExtraction() {
  setSelectionMode(null); extracted.hidden = true; dungeonName.value = ''; dungeonSystem.value = selectedSystem = ''; regions = []; pendingPoints = null; targetRegion = null; drawing = false; drawingPoints = []; sourcePages = [];
  textButton.disabled = true; editor.hidden = true; linkedImageData = null; linkedImage.removeAttribute('src'); linkedImage.hidden = true; textSource.textContent = ''; saveLink.disabled = true;
  mapCanvas.width = mapCanvas.height = mapOverlay.width = mapOverlay.height = 0;
  mapOverlay.classList.remove('drawing'); drawButton.setAttribute('aria-pressed', 'false'); cancelButton.disabled = true;
  mapHint.textContent = 'Select “Draw area” to start linking a location.';
  regionList.replaceChildren(); const empty = document.createElement('p'); empty.className = 'empty-links'; empty.textContent = 'No areas linked yet.'; regionList.append(empty);
}
cropButton.addEventListener('click', () => {
  if (!extracted.hidden && !window.confirm('Replace the extracted dungeon? Its name and linked areas will be cleared.')) return;
  setSelectionMode(selectionMode === 'crop' ? null : 'crop');
});
textButton.addEventListener('click', () => setSelectionMode(selectionMode === 'text' ? null : 'text'));
selectionOverlay.addEventListener('pointerdown', event => {
  if (!selectionMode || !preview.width || !spreadLayout.length || event.button !== 0) return;
  rectangleStart = canvasPoint(event, selectionOverlay); selectionOverlay.setPointerCapture(event.pointerId); event.preventDefault();
});
selectionOverlay.addEventListener('pointermove', event => {
  if (!rectangleStart) return;
  const endPoint = canvasPoint(event, selectionOverlay), ctx = selectionOverlay.getContext('2d');
  ctx.clearRect(0, 0, selectionOverlay.width, selectionOverlay.height);
  ctx.fillStyle = 'rgba(196,232,137,.20)'; ctx.strokeStyle = '#c4e889'; ctx.lineWidth = Math.max(2, selectionOverlay.width / 700);
  ctx.fillRect(rectangleStart.x, rectangleStart.y, endPoint.x - rectangleStart.x, endPoint.y - rectangleStart.y);
  ctx.strokeRect(rectangleStart.x, rectangleStart.y, endPoint.x - rectangleStart.x, endPoint.y - rectangleStart.y);
});
selectionOverlay.addEventListener('pointercancel', () => { rectangleStart = null; setSelectionMode(selectionMode); });
selectionOverlay.addEventListener('pointerup', async event => {
  if (!rectangleStart) return;
  const endPoint = canvasPoint(event, selectionOverlay);
  const rect = { x: Math.floor(Math.min(rectangleStart.x, endPoint.x)), y: Math.floor(Math.min(rectangleStart.y, endPoint.y)), width: Math.ceil(Math.abs(endPoint.x - rectangleStart.x)), height: Math.ceil(Math.abs(endPoint.y - rectangleStart.y)) };
  rectangleStart = null;
  if (rect.width < 5 || rect.height < 5) { setSelectionMode(selectionMode); return; }
  if (selectionMode === 'crop') {
    if (!spreadLayout.some(item => rect.x < item.x + item.width && rect.x + rect.width > item.x && rect.y < item.height)) { selectionHint.textContent = 'Select an area that overlaps a visible PDF page.'; return; }
    const image = document.createElement('canvas'); image.width = rect.width; image.height = rect.height;
    image.getContext('2d').drawImage(preview, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
    resetExtraction(); mapCanvas.width = mapOverlay.width = image.width; mapCanvas.height = mapOverlay.height = image.height;
    mapCanvas.getContext('2d').drawImage(image, 0, 0); fitDungeonImage(); extracted.hidden = false;
    extracted.scrollIntoView({ behavior: 'smooth', block: 'start' }); dungeonName.focus({ preventScroll: true });
  } else if (selectionMode === 'text') {
    const pages = spreadLayout.filter(item => rect.x < item.x + item.width && rect.x + rect.width > item.x && rect.y < item.height).map(item => item.number);
    if (!pages.length) { selectionHint.textContent = 'Select an area that overlaps a visible PDF page.'; return; }
    const image = document.createElement('canvas'); image.width = rect.width; image.height = rect.height;
    image.getContext('2d').drawImage(preview, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
    linkedImageData = image.toDataURL('image/png'); linkedImage.src = linkedImageData; linkedImage.hidden = false; sourcePages = pages;
    textSource.textContent = `PDF page${pages.length > 1 ? 's' : ''}: ${pages.join(', ')}`;
    saveLink.disabled = false; setSelectionMode(null);
    mapHint.textContent = 'Review the selected image, then save the area link.'; editor.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
});
function paintRegions() {
  const ctx = mapOverlay.getContext('2d'); ctx.clearRect(0, 0, mapOverlay.width, mapOverlay.height);
  const paths = [...regions.map(region => region.points), ...(pendingPoints ? [pendingPoints] : []), ...(drawingPoints.length ? [drawingPoints] : [])];
  for (const points of paths) {
    if (!points.length) continue;
    ctx.beginPath(); ctx.moveTo(points[0].x, points[0].y); for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
    if (points !== drawingPoints) ctx.closePath();
    ctx.strokeStyle = markerColor.value; ctx.lineWidth = Number(markerWidth.value) * Math.max(1, mapOverlay.width / 1200); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    if (points !== drawingPoints) { ctx.fillStyle = 'rgba(196,232,137,.25)'; ctx.fill(); }
    const index = regions.findIndex(region => region.points === points);
    if (index >= 0) { const fontSize = Math.max(18, mapOverlay.width / 45); ctx.font = `bold ${fontSize}px sans-serif`; ctx.lineWidth = Math.max(3, fontSize / 6); ctx.strokeStyle = '#101714'; ctx.strokeText(String(index + 1), points[0].x, points[0].y); ctx.fillStyle = '#fff'; ctx.fillText(String(index + 1), points[0].x, points[0].y); }
  }
}
function cancelDrawing() {
  drawing = false; drawingPoints = []; pendingPoints = null; targetRegion = null; mapOverlay.classList.remove('drawing'); drawButton.setAttribute('aria-pressed', 'false');
  cancelButton.disabled = true; textButton.disabled = true; editor.hidden = true; linkedImageData = null; linkedImage.removeAttribute('src'); linkedImage.hidden = true; sourcePages = []; saveLink.disabled = true;
  if (selectionMode === 'text') setSelectionMode(null);
  mapHint.textContent = 'Select “Draw area” to start linking a location.'; paintRegions();
}
drawButton.addEventListener('click', () => {
  if ((pendingPoints || targetRegion) && !window.confirm('Discard the link you are adding?')) return;
  cancelDrawing(); drawing = true; mapOverlay.classList.add('drawing'); drawButton.setAttribute('aria-pressed', 'true'); cancelButton.disabled = false;
  mapHint.textContent = 'Drag a freeform outline around an area of the dungeon.';
});
cancelButton.addEventListener('click', cancelDrawing);
mapOverlay.addEventListener('pointerdown', event => { if (!drawing || event.button !== 0) return; drawingPoints = [canvasPoint(event, mapOverlay)]; mapOverlay.setPointerCapture(event.pointerId); event.preventDefault(); });
mapOverlay.addEventListener('pointermove', event => { if (!drawing || !drawingPoints.length) return; drawingPoints.push(canvasPoint(event, mapOverlay)); paintRegions(); });
mapOverlay.addEventListener('pointercancel', () => { drawingPoints = []; paintRegions(); });
mapOverlay.addEventListener('pointerup', event => {
  if (!drawing || !drawingPoints.length) return;
  drawingPoints.push(canvasPoint(event, mapOverlay));
  const bounds = drawingPoints.reduce((box, point) => ({ minX: Math.min(box.minX, point.x), maxX: Math.max(box.maxX, point.x), minY: Math.min(box.minY, point.y), maxY: Math.max(box.maxY, point.y) }), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
  if (drawingPoints.length < 3 || bounds.maxX - bounds.minX < 5 || bounds.maxY - bounds.minY < 5) { drawingPoints = []; paintRegions(); return; }
  pendingPoints = drawingPoints; drawingPoints = []; drawing = false; mapOverlay.classList.remove('drawing'); drawButton.setAttribute('aria-pressed', 'false');
  textButton.disabled = false; editor.hidden = false; paintRegions();
  mapHint.textContent = 'Now select the matching description in the PDF preview.'; setSelectionMode('text');
  document.querySelector('.preview-heading').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
markerColor.addEventListener('input', paintRegions);
markerWidth.addEventListener('input', () => { markerWidthValue.value = markerWidth.value; paintRegions(); });
saveLink.addEventListener('click', () => {
  if ((!pendingPoints && !targetRegion) || !linkedImageData) return;
  const link = { image: linkedImageData, pages: sourcePages.slice() };
  if (targetRegion) targetRegion.links.push(link);
  else regions.push({ name: '', points: pendingPoints, links: [link], creatures: [] });
  renderRegionList(); cancelDrawing();
});
function startAdditionalLink(region, index) {
  if ((pendingPoints || targetRegion || drawing) && !window.confirm('Discard the link you are adding?')) return;
  cancelDrawing(); targetRegion = region; cancelButton.disabled = false;
  textButton.disabled = false; editor.hidden = false;
  mapHint.textContent = `Select another PDF excerpt for area ${index + 1}.`;
  setSelectionMode('text');
  document.querySelector('.preview-heading').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function areaLabel(region, index) { return region.name?.trim() ? `Area ${index + 1} — ${region.name.trim()}` : `Area ${index + 1}`; }
const starfinderFiles = ['bestiary','interstellar-species','pact-worlds','aeon-throne','attack-of-the-swarm','signal-of-screams','devastation-ark','threefold-conspiracy','dawn-of-flame','drift-hackers','dead-suns','fly-free-or-die','horizons-of-the-vast','drift-crashers','mechageddon','scoured-stars'];
let starfinderCatalog;
async function creatureCatalog(system) {
  if (system === 'dnd') {
    if (window.dndBestiaryReady) await window.dndBestiaryReady;
    if (!window.dndBestiaryData?.monster) throw new Error('D&D bestiary unavailable');
    return window.dndBestiaryData.monster.map(c => ({ id: JSON.stringify([c.name, c.source]), name: c.name, source: c.source, hash: `#${encodeURIComponent(c.name.toLowerCase())}_${encodeURIComponent(c.source.toLowerCase())}` }));
  }
  if (!starfinderCatalog) starfinderCatalog = Promise.all(starfinderFiles.map(async file => {
    const response = await fetch(`data/starfinder-${file}.json`);
    if (!response.ok) throw new Error('Starfinder bestiary unavailable');
    return response.json();
  })).then(groups => groups.flat().map((c, index) => ({ id: JSON.stringify([c.name, c.source || '', c.archive || '', c.page || '', c.cr || '']), name: c.name, source: c.source || `Alien Archive ${c.archive || 1}`, index })));
  try { return await starfinderCatalog; } catch (error) { starfinderCatalog = null; throw error; }
}
function renderCreatureBlocks(container, creatures, system) {
  if (!creatures?.length) return;
  const heading = document.createElement('h4'); heading.textContent = 'Creatures'; container.append(heading);
  for (const creature of creatures) {
    const details = document.createElement('details'); details.className = 'dungeon-creature';
    const summary = document.createElement('summary'); summary.textContent = `${creature.count} × ${creature.name}`; details.append(summary);
    details.addEventListener('toggle', async () => {
      if (!details.open || details.dataset.loaded) return;
      details.dataset.loaded = 'true';
      const message = document.createElement('p'); message.textContent = 'Loading stat block…'; details.append(message);
      try {
        const match = (await creatureCatalog(system)).find(c => c.id === creature.id);
        if (!match) { message.textContent = 'This creature is no longer available in the bestiary.'; return; }
        const frame = document.createElement('iframe'); frame.title = `Stat block for ${creature.name}`; frame.loading = 'lazy';
        frame.src = system === 'dnd' ? `dnd-bestiary.html?embed=1${match.hash}` : `starfinder.html?embed=1&creature=${match.index}`;
        message.replaceWith(frame);
      } catch { message.textContent = 'Could not load the bestiary. Close and reopen to retry.'; delete details.dataset.loaded; }
    });
    container.append(details);
  }
}
function renderCreatureEditor(row, region, index) {
  const section = document.createElement('section'); section.className = 'creature-editor';
  const label = document.createElement('h4'); label.textContent = 'Area creatures'; section.append(label);
  region.creatures ||= [];
  if (!dungeonSystem.value) { const hint = document.createElement('p'); hint.textContent = 'Choose a game system to add creatures.'; section.append(hint); row.append(section); return; }
  for (const [i, creature] of region.creatures.entries()) {
    const controls = document.createElement('div'); controls.className = 'creature-controls';
    const name = document.createElement('span'); name.textContent = creature.name;
    const countLabel = document.createElement('label'); countLabel.textContent = 'Number ';
    const count = document.createElement('input'); count.type = 'number'; count.min = '1'; count.step = '1'; count.value = creature.count; count.setAttribute('aria-label', `Number of ${creature.name} in area ${index + 1}`);
    count.addEventListener('change', () => { const n = Number(count.value); creature.count = Number.isSafeInteger(n) && n > 0 ? n : creature.count; count.value = creature.count; renderRegionList(); });
    countLabel.append(count); const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove creature'; remove.addEventListener('click', () => { region.creatures.splice(i, 1); renderRegionList(); }); controls.append(name, countLabel, remove); section.append(controls);
  }
  renderCreatureBlocks(section, region.creatures, dungeonSystem.value);
  const searchLabel = document.createElement('label'); searchLabel.className = 'creature-search'; searchLabel.textContent = 'Find a creature';
  const search = document.createElement('input'); search.type = 'search'; search.placeholder = 'Search the selected bestiary'; searchLabel.append(search); section.append(searchLabel);
  const results = document.createElement('div'); results.className = 'creature-results'; section.append(results);
  let request = 0;
  search.addEventListener('input', async () => {
    const id = ++request, query = search.value.trim().toLocaleLowerCase(); results.replaceChildren(); if (!query) return;
    results.textContent = 'Searching…';
    try {
      const catalog = await creatureCatalog(dungeonSystem.value); if (id !== request || !section.isConnected) return;
      const matches = catalog.filter(c => c.name.toLocaleLowerCase().includes(query)); results.replaceChildren();
      if (!matches.length) { results.textContent = 'No creatures found.'; return; }
      for (const c of matches.slice(0, 30)) {
        const button = document.createElement('button'); button.type = 'button'; button.textContent = `${c.name} · ${c.source}`; button.addEventListener('click', () => { const existing = region.creatures.find(item => item.id === c.id); if (existing) existing.count++; else region.creatures.push({ id: c.id, name: c.name, count: 1 }); renderRegionList(); }); results.append(button);
      }
      if (matches.length > 30) { const hint = document.createElement('p'); hint.textContent = 'Showing first 30 results; refine your search.'; results.append(hint); }
    } catch { if (id === request) results.textContent = 'Could not load the bestiary.'; }
  });
  row.append(section);
}
function renderRegionList() {
  regionList.replaceChildren();
  regions.forEach((region, index) => {
    const row = document.createElement('div'); row.className = 'region-item';
    const title = document.createElement('strong'); title.textContent = `Area ${index + 1}`;
    const nameLabel = document.createElement('label'); nameLabel.className = 'area-name'; nameLabel.textContent = 'Area name';
    const nameInput = document.createElement('input'); nameInput.type = 'text'; nameInput.maxLength = 150; nameInput.placeholder = `Area ${index + 1}`; nameInput.value = region.name || ''; nameInput.setAttribute('aria-label', `Name for area ${index + 1}`);
    nameInput.addEventListener('input', () => { region.name = nameInput.value; }); nameLabel.append(nameInput);
    row.append(title, nameLabel);
    region.links.forEach((link, linkIndex) => {
      const entry = document.createElement('div'); entry.className = 'area-link';
      const label = document.createElement('p'); label.textContent = `Link ${linkIndex + 1}${link.pages.length ? ` · PDF page${link.pages.length > 1 ? 's' : ''} ${link.pages.join(', ')}` : ''}`;
      const content = document.createElement(link.image ? 'img' : 'p');
      if (link.image) { content.src = link.image; content.alt = `PDF excerpt ${linkIndex + 1} for area ${index + 1}`; } else content.textContent = link.text;
      const removeLink = document.createElement('button'); removeLink.type = 'button'; removeLink.textContent = 'Remove link'; removeLink.setAttribute('aria-label', `Remove link ${linkIndex + 1} from area ${index + 1}`);
      removeLink.addEventListener('click', () => { region.links.splice(linkIndex, 1); renderRegionList(); });
      entry.append(label, content, removeLink); row.append(entry);
    });
    renderCreatureEditor(row, region, index);
    const add = document.createElement('button'); add.type = 'button'; add.textContent = 'Add link'; add.setAttribute('aria-label', `Add link to area ${index + 1}`);
    add.addEventListener('click', () => startAdditionalLink(region, index));
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove area'; remove.setAttribute('aria-label', `Remove area ${index + 1}`);
    remove.addEventListener('click', () => { if (targetRegion === region) cancelDrawing(); regions.splice(index, 1); renderRegionList(); paintRegions(); });
    row.append(add, remove); regionList.append(row);
  });
  if (!regions.length) { const empty = document.createElement('p'); empty.className = 'empty-links'; empty.textContent = 'No areas linked yet.'; regionList.append(empty); }
}

// Save an editable copy of the extraction without uploading the PDF.
document.querySelector('#export-dungeon').addEventListener('click', () => {
  if (!dungeonSystem.value) { mapHint.textContent = 'Choose a game system before downloading the dungeon.'; dungeonSystem.focus(); return; }
  const data = { format: 'relic-dungeon', version: 1, system: dungeonSystem.value, name: dungeonName.value, source: file?.name || '', image: mapCanvas.toDataURL('image/png'), markerStyle: { color: markerColor.value, width: Number(markerWidth.value) }, regions };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = `${(dungeonName.value.trim() || 'dungeon').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')}.json`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
document.querySelector('#import-dungeon').addEventListener('change', async event => {
  const selected = event.target.files[0]; event.target.value = ''; if (!selected) return;
  try {
    const data = JSON.parse(await selected.text());
    const restoredRegions = readDungeonRegions(data);
    const image = new Image(); image.src = data.image; await image.decode();
    if (!image.width || !image.height) throw new Error('The saved dungeon has no image.');
    if (!extracted.hidden && !window.confirm('Replace the current extracted dungeon with the saved one?')) return;
    resetExtraction(); dungeonName.value = typeof data.name === 'string' ? data.name : ''; dungeonSystem.value = selectedSystem = data.system || '';
    mapCanvas.width = mapOverlay.width = image.width; mapCanvas.height = mapOverlay.height = image.height;
    mapCanvas.getContext('2d').drawImage(image, 0, 0); fitDungeonImage(); regions = restoredRegions; extracted.hidden = false;
    markerColor.value = /^#[0-9a-f]{6}$/i.test(data.markerStyle?.color || '') ? data.markerStyle.color : '#c4e889';
    markerWidth.value = Number.isFinite(data.markerStyle?.width) ? Math.min(12, Math.max(1, data.markerStyle.width)) : 3; markerWidthValue.value = markerWidth.value;
    renderRegionList(); paintRegions();
    mapHint.textContent = data.source && file?.name !== data.source ? `Saved from ${data.source}; the current PDF is ${file.name}.` : 'Saved dungeon opened. Select “Draw area” to add another link.';
  } catch (error) { mapHint.textContent = `Could not open saved dungeon: ${error.message}`; }
});

function readDungeonRegions(data) {
  const validLink = link => link && Array.isArray(link.pages) && (typeof link.text === 'string' || (typeof link.image === 'string' && link.image.startsWith('data:image/png;base64,')));
  if (!data || data.format !== 'relic-dungeon' || data.version !== 1 || typeof data.image !== 'string' || !data.image.startsWith('data:image/png;base64,') || !Array.isArray(data.regions) || data.regions.some(region => !region || !Array.isArray(region.points) || region.points.length < 3 || region.points.some(point => !point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) || (Array.isArray(region.links) ? !region.links.every(validLink) : !validLink(region)))) throw new Error('This is not a valid saved dungeon.');
  if (data.system != null && !['dnd', 'starfinder'].includes(data.system)) throw new Error('Unknown dungeon game system.');
  if (data.regions.some(region => region.creatures != null && (!Array.isArray(region.creatures) || region.creatures.some(c => !c || typeof c.id !== 'string' || typeof c.name !== 'string' || !Number.isSafeInteger(c.count) || c.count < 1)))) throw new Error('Invalid area creatures.');
  if (!data.system && data.regions.some(region => region.creatures?.length)) throw new Error('Dungeon creatures have no game system.');
  return data.regions.map(region => ({ creatures: region.creatures || [], name: typeof region.name === 'string' ? region.name : '', points: region.points, links: Array.isArray(region.links) ? region.links : [{ ...(region.image ? { image: region.image } : { text: region.text }), pages: region.pages }] }));
}
const browseFile = document.querySelector('#browse-file');
const browseView = document.querySelector('#browse-view');
const browseStatus = document.querySelector('#browse-status');
const browseMap = document.querySelector('#browse-map');
const browseOverlay = document.querySelector('#browse-overlay');
const browseSurface = document.querySelector('.browse-map-surface');
const browseAreas = document.querySelector('#browse-areas');
const browseDetails = document.querySelector('#browse-details');
let browseSystem = '';
let browseRegions = [], browseSelected = -1, browseStyle = { color: '#c4e889', width: 3 }, browseLoadId = 0;
function browsePath(points) {
  const path = new Path2D(); path.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) path.lineTo(point.x, point.y);
  path.closePath(); return path;
}
function paintBrowse() {
  const ctx = browseOverlay.getContext('2d'); ctx.clearRect(0, 0, browseOverlay.width, browseOverlay.height);
  browseRegions.forEach((region, index) => {
    const path = browsePath(region.points); ctx.fillStyle = index === browseSelected ? 'rgba(255,255,255,.35)' : 'rgba(196,232,137,.20)'; ctx.fill(path);
    ctx.strokeStyle = browseStyle.color; ctx.lineWidth = browseStyle.width * Math.max(1, browseOverlay.width / 1200); ctx.lineJoin = 'round'; ctx.stroke(path);
    const first = region.points[0], size = Math.max(18, browseOverlay.width / 45); ctx.font = `bold ${size}px sans-serif`; ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = '#101714'; ctx.strokeText(String(index + 1), first.x, first.y); ctx.fillStyle = '#fff'; ctx.fillText(String(index + 1), first.x, first.y);
  });
}
function selectBrowseArea(index) {
  browseSelected = index; paintBrowse();
  [...browseAreas.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  browseDetails.replaceChildren();
  const title = document.createElement('h3'); title.textContent = areaLabel(browseRegions[index], index); browseDetails.append(title);
  const links = browseRegions[index].links;
  if (!links.length) { const empty = document.createElement('p'); empty.textContent = 'No linked excerpts for this area.'; browseDetails.append(empty); }
  links.forEach((link, i) => {
    const label = document.createElement('p'); label.textContent = `Link ${i + 1}${link.pages.length ? ` · PDF page${link.pages.length > 1 ? 's' : ''} ${link.pages.join(', ')}` : ''}`; browseDetails.append(label);
    const content = document.createElement(link.image ? 'img' : 'p');
    if (link.image) { content.src = link.image; content.alt = `PDF excerpt ${i + 1} for area ${index + 1}`; } else content.textContent = link.text;
    browseDetails.append(content);
  });
}
browseOverlay.addEventListener('click', event => {
  const point = canvasPoint(event, browseOverlay), ctx = browseOverlay.getContext('2d');
  for (let i = browseRegions.length - 1; i >= 0; i--) if (ctx.isPointInPath(browsePath(browseRegions[i].points), point.x, point.y)) { selectBrowseArea(i); return; }
});
browseFile.addEventListener('change', async () => {
  const selected = browseFile.files[0]; browseFile.value = ''; if (!selected) return;
  const id = ++browseLoadId; browseStatus.textContent = 'Opening dungeon…';
  try {
    const data = JSON.parse(await selected.text()), restored = readDungeonRegions(data);
    const image = new Image(); image.src = data.image; await image.decode();
    if (id !== browseLoadId) return;
    if (!image.width || !image.height) throw new Error('The saved dungeon has no image.');
    browseRegions = restored; browseSystem = data.system || ''; browseSelected = -1;
    browseStyle = { color: /^#[0-9a-f]{6}$/i.test(data.markerStyle?.color || '') ? data.markerStyle.color : '#c4e889', width: Number.isFinite(data.markerStyle?.width) ? Math.min(12, Math.max(1, data.markerStyle.width)) : 3 };
    browseMap.width = browseOverlay.width = image.width; browseMap.height = browseOverlay.height = image.height;
    browseMap.getContext('2d').drawImage(image, 0, 0); browseSurface.style.setProperty('--fit-width', `${69 * image.width / image.height}vh`);
    document.querySelector('#browse-title').textContent = typeof data.name === 'string' && data.name.trim() ? data.name : 'Untitled dungeon';
    browseAreas.replaceChildren(); browseRegions.forEach((region, index) => { const button = document.createElement('button'); button.type = 'button'; button.textContent = areaLabel(region, index); button.setAttribute('aria-pressed', 'false'); button.addEventListener('click', () => selectBrowseArea(index)); browseAreas.append(button); });
    browseDetails.replaceChildren(); const hint = document.createElement('p'); hint.textContent = browseRegions.length ? 'Select an area to see its links.' : 'This dungeon has no marked areas.'; browseDetails.append(hint);
    browseView.hidden = false; browseStatus.textContent = ''; paintBrowse(); if (!browsePanel.hidden) browseView.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) { if (id === browseLoadId) browseStatus.textContent = `Could not open dungeon: ${error.message}`; }
});
document.querySelector('#close-browse').addEventListener('click', () => { ++browseLoadId; browseView.hidden = true; browseStatus.textContent = ''; });

// The separator changes the map share; both canvases and excerpts follow their pane width.
const browseLayout = document.querySelector('.browse-layout');
const browseDivider = document.querySelector('#browse-divider');
let resizeStart = null;
function resizeBrowseMap(width) {
  const total = browseLayout.getBoundingClientRect().width;
  if (!total) return;
  const dividerWidth = browseDivider.getBoundingClientRect().width;
  const minimum = Math.min(180, (total - dividerWidth) / 2);
  const maximum = Math.max(minimum, total - dividerWidth - Math.min(220, (total - dividerWidth) / 2));
  const value = Math.max(minimum, Math.min(maximum, width));
  const percentage = value / total * 100;
  browseLayout.style.setProperty('--map-width', `${percentage}%`);
  browseDivider.setAttribute('aria-valuenow', String(Math.round(percentage)));
}
browseDivider.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  resizeStart = { x: event.clientX, width: document.querySelector('#browse-map-pane').getBoundingClientRect().width };
  browseDivider.setPointerCapture(event.pointerId); browseLayout.classList.add('resizing'); event.preventDefault();
});
browseDivider.addEventListener('pointermove', event => { if (resizeStart) resizeBrowseMap(resizeStart.width + event.clientX - resizeStart.x); });
function endBrowseResize() { resizeStart = null; browseLayout.classList.remove('resizing'); }
browseDivider.addEventListener('pointerup', endBrowseResize);
browseDivider.addEventListener('pointercancel', endBrowseResize);
browseDivider.addEventListener('lostpointercapture', endBrowseResize);
browseDivider.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault(); const amount = event.shiftKey ? 50 : 10;
  resizeBrowseMap(document.querySelector('#browse-map-pane').getBoundingClientRect().width + (event.key === 'ArrowRight' ? amount : -amount));
});

const parsePanel = document.querySelector('#parse-panel');
const browsePanel = document.querySelector('#browse-panel');
const parseMode = document.querySelector('#parse-mode');
const browseMode = document.querySelector('#browse-mode');
const modeDescription = document.querySelector('#mode-description');
function setMode(mode) {
  const browsing = mode === 'browse';
  parsePanel.hidden = browsing; browsePanel.hidden = !browsing;
  parseMode.setAttribute('aria-pressed', String(!browsing)); browseMode.setAttribute('aria-pressed', String(browsing));
  modeDescription.textContent = browsing ? 'Open a saved dungeon and explore its marked areas.' : 'Choose a PDF, then select the pages you want to explore.';
}
parseMode.addEventListener('click', () => setMode('parse'));
browseMode.addEventListener('click', () => setMode('browse'));
