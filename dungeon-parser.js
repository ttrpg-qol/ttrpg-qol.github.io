const fileInput = document.querySelector('#pdf-file');
const workspace = document.querySelector('#workspace');
const status = document.querySelector('#status');
const start = document.querySelector('#range-start');
const end = document.querySelector('#range-end');
const preview = document.querySelector('#pdf-preview');
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
let file, pdf, total = 0, page = 1, requestId = 0, renderTask;
pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';

async function showPage() {
  const id = ++requestId;
  if (renderTask) renderTask.cancel();
  previous.disabled = page <= Number(start.value);
  next.disabled = page >= Number(end.value);
  document.querySelector('#page-label').textContent = `Page ${page} of ${total}`;
  status.textContent = 'Loading page…';
  try {
    const pdfPage = await pdf.getPage(page);
    if (id !== requestId) return;
    const viewport = pdfPage.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
    const task = pdfPage.render({ canvasContext: canvas.getContext('2d'), viewport });
    renderTask = task;
    await task.promise;
    if (id !== requestId) return;
    preview.width = canvas.width; preview.height = canvas.height;
    preview.getContext('2d').drawImage(canvas, 0, 0);
    status.textContent = '';
  } catch (error) { if (id === requestId && error.name !== 'RenderingCancelledException') status.textContent = `Could not render this page: ${error.message}`; }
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
  const needsPreview = selectedPage !== page || !preview.width;
  page = selectedPage;
  previous.disabled = page <= first; next.disabled = page >= last;
  if (needsPreview) showPage();
}
fileInput.addEventListener('change', async () => {
  if (!fileInput.files[0]) return;
  file = fileInput.files[0]; fileInput.value = ''; const id = ++requestId;
  workspace.hidden = true;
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
previous.addEventListener('click', () => { if (page > Number(start.value)) { page--; showPage(); } });
next.addEventListener('click', () => { if (page < Number(end.value)) { page++; showPage(); } });

const zoomOut = document.querySelector('#zoom-out');
const zoomIn = document.querySelector('#zoom-in');
const zoomLevel = document.querySelector('#zoom-level');
let zoom = 100;
function updateZoom() {
  preview.style.setProperty('--page-zoom', `${zoom}%`);
  zoomLevel.textContent = `${zoom}%`;
  zoomOut.disabled = zoom <= 50;
  zoomIn.disabled = zoom >= 200;
}
zoomOut.addEventListener('click', () => { zoom = Math.max(50, zoom - 25); updateZoom(); });
zoomIn.addEventListener('click', () => { zoom = Math.min(200, zoom + 25); updateZoom(); });
updateZoom();
